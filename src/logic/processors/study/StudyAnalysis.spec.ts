import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetDatabaseVersions } from "@/logic/communicators/unipept/DatabaseVersion";
import { postBodies } from "../../../../tests/unit/fetchMock";
import { memoryCache } from "../../../../tests/unit/lruCacheIdbMock";
import { madeUpStudy, mockStudyApi, STUDY_API, studySamples } from "../../../../tests/unit/studyApi";
import { analyseStudy } from "./StudyAnalysis";
import type { StudyInput } from "./StudyAnalysis";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const analyse = (input: Partial<StudyInput> = {}) => analyseStudy({
    samples: studySamples(), filterDuplicates: false, equate: true, tryptic: false, useCrap: false, baseUrl: STUDY_API,
    ...input
});
const [peptide] = madeUpStudy.peptides;
const [nearMiss] = madeUpStudy.nearMisses;
const sum = (rows: Iterable<ArrayLike<number>>) =>
    [...rows].reduce((total, row) => Array.from(row).reduce((a, b) => a + b, total), 0);

describe("analyseStudy", () => {
    /** The requests for the peptides: their settings and the number of peptides. */
    const requested = ({ requests }: ReturnType<typeof mockStudyApi>) =>
        (postBodies(requests) as { peptides?: string[] }[])
            .filter(body => body.peptides)
            .map(({ peptides, ...settings }) => ({ ...settings, count: peptides!.length }));

    beforeEach(() => {
        forgetDatabaseVersions();
        memoryCache.clear();
    });
    afterEach(() => vi.unstubAllGlobals());

    it("gives every peptide its species, family and annotations, and the amounts", async () => {
        mockStudyApi();

        const { peptides } = await analyse();

        expect(peptides.map(peptide => ({
            ...peptide, annotations: peptide.annotations.sort(), amounts: [...peptide.amounts]
        }))).toEqual(madeUpStudy.peptides.map(({ matches: _, ...expected }) => expected));
    });

    it("divides the amounts over the species and the families", async () => {
        mockStudyApi();

        const { species, families } = await analyse();

        expect([...species.keys()].sort((a, b) => a - b)).toEqual([817, 820, 821, 166486]);
        expect(sum(species.values()))
            .toBeCloseTo(sum(madeUpStudy.peptides.filter(({ species }) => species.length > 0).map(p => p.amounts)), 6);
        expect([...families.keys()].sort((a, b) => a - b)).toEqual([815, 186803, 216572]);
    });

    it("looks up the peptides without a match again, with one amino acid replaced", async () => {
        const api = mockStudyApi({ [nearMiss.sequence]: {
            fa: { counts: { all: 8, EC: 8, GO: 0, IPR: 0 }, data: { "EC:1.1.1.1": 2, "EC:2.7.1.11": 1 } }
        } });

        const { peptides, nearMisses } = await analyse();

        expect(requested(api)).toEqual([
            { equate_il: true, tryptic: false, cutoff: 100_000, report_taxa_fa: true, count: 252 },
            { equate_il: true, tryptic: false, one_substitution: true, report_taxa: true, count: 5 }
        ]);
        expect(nearMisses.size).toBe(5);
        expect(nearMisses.get(nearMiss.sequence)).toEqual(["EC:1.1.1.1"]);
        expect(peptides.some(({ sequence }) => nearMisses.has(sequence))).toBe(false);
    });

    it("looks up the taxa of the matches and of the near misses", async () => {
        const { requests } = mockStudyApi();

        await analyse();

        const taxids = (postBodies(requests) as { taxids?: number[] }[]).flatMap(body => body.taxids ?? []);
        expect(taxids.sort((a, b) => a - b)).toEqual(madeUpStudy.taxa.map(({ id }) => id));
    });

    it("does not take a peptide with a match outside the filter for a near miss", async () => {
        const api = mockStudyApi({}, [peptide.sequence]);

        const { peptides } = await analyse({ filter: { taxa: [2] } });

        expect(requested(api)).toEqual([
            expect.objectContaining({ filter: { taxa: [2] }, report_taxa_fa: true, count: 252 }),
            { equate_il: true, tryptic: false, cutoff: 1, count: 6 },
            expect.objectContaining({ filter: { taxa: [2] }, one_substitution: true, count: 5 })
        ]);
        expect(peptides.map(({ sequence }) => sequence)).not.toContain(peptide.sequence);
    });

    it("leaves out the peptides of contaminants when the cRAP filter is on", async () => {
        const crap = { crap_filtered: true };
        const api = mockStudyApi({ [peptide.sequence]: crap, [nearMiss.sequence]: crap });

        const filtered = await analyse({ useCrap: true });
        expect(filtered.peptides).toHaveLength(246);
        expect(filtered.nearMisses.size).toBe(4);
        // It has a match, so it is no near miss
        expect(requested(api)[1].count).toBe(5);

        const all = await analyse();
        expect(all.peptides).toHaveLength(247);
        expect(all.nearMisses.size).toBe(5);
    });

    it("counts how often a peptide is in the text of a sample", async () => {
        mockStudyApi();
        const { sequence } = peptide;

        const { peptides } = await analyse({ samples: [
            `${sequence}\r\n${sequence.toLowerCase()}\nAALT\n\n${sequence}`, sequence, new Map([[sequence, 2.5]])
        ] });

        expect(peptides.map(({ sequence, amounts }) => [sequence, [...amounts]])).toEqual([[sequence, [3, 1, 2.5]]]);
    });

    it("counts every peptide once in a sample when duplicates are filtered", async () => {
        mockStudyApi();
        const { sequence } = peptide;

        const { peptides } = await analyse({ filterDuplicates: true, samples: [
            `${sequence}\n${sequence.toLowerCase()}`, "", new Map([[sequence, 2.5]]), new Map([[sequence, 0]])
        ] });

        expect(peptides.map(({ amounts }) => [...amounts])).toEqual([[1, 0, 1, 0]]);
    });

    it("adds up a peptide in small letters, in capitals and with a space, for each sample", async () => {
        mockStudyApi();

        const { peptides } = await analyse({ samples: [
            new Map([[peptide.sequence, 3], [peptide.sequence.toLowerCase(), 4], [`${peptide.sequence} `, 1]]),
            new Map(),
            new Map([[peptide.sequence.toLowerCase(), 5]])
        ] });

        expect(peptides.map(({ amounts }) => [...amounts])).toEqual([[8, 0, 5]]);
    });

    it("does not look up peptides of fewer than 5 amino acids", async () => {
        const { requests } = mockStudyApi();

        await analyse({ samples: [new Map([["", 1], ["AALK ", 1], ["AALTK", 1]])] });

        expect(postBodies(requests)[0]).toMatchObject({ peptides: ["AALTK"] });
    });
});
