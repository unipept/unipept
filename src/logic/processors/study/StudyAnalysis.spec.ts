import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetDatabaseVersions } from "@/logic/communicators/unipept/DatabaseVersion";
import { postBodies } from "../../../../tests/unit/fetchMock";
import { memoryCache } from "../../../../tests/unit/lruCacheIdbMock";
import { madeUpStudy, mockStudyApi, STUDY_API, studySamples } from "../../../../tests/unit/studyApi";
import { analyseStudy } from "./StudyAnalysis";
import type { StudyInput, StudyProgress } from "./StudyAnalysis";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const analyse = (input: Partial<StudyInput> = {}, onProgress?: (progress: StudyProgress) => void) => analyseStudy({
    samples: studySamples(), filterDuplicates: false, equate: true, tryptic: false, useCrap: false, baseUrl: STUDY_API,
    ...input
}, onProgress);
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

        expect(peptides.map(({ higherTaxa: _, ...peptide }) => ({
            ...peptide, annotations: peptide.annotations.sort(), amounts: [...peptide.amounts]
        }))).toEqual(madeUpStudy.peptides.map(({ matches: _, ...expected }) =>
            ({ ...expected, isAnimalOrPlant: false })));
    });

    it("sends the lost requests for the peptides and the taxa again", async () => {
        const { fetch } = mockStudyApi();
        const answer = fetch.getMockImplementation()!;
        const lost = new Set<string>();
        fetch.mockImplementation(async (url, init) => {
            if (lost.has(String(url))) {
                return answer(url, init);
            }
            lost.add(String(url));
            throw new TypeError("Failed to fetch");
        });
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

        const analysis = analyse();
        const isDone = vi.fn();
        analysis.then(isDone, isDone);
        await vi.waitFor(async () => {
            await vi.advanceTimersByTimeAsync(1000);
            expect(isDone).toHaveBeenCalled();
        }, { interval: 1 });
        vi.useRealTimers();

        expect((await analysis).peptides).toHaveLength(madeUpStudy.peptides.length);
        expect(lost.size).toBe(3);
    });

    it("divides the amounts over the species and the families", async () => {
        mockStudyApi();

        const { species, families } = await analyse();

        expect([...species.keys()].sort((a, b) => a - b)).toEqual([817, 820, 821, 166486]);
        expect(sum(species.values()))
            .toBeCloseTo(sum(madeUpStudy.peptides.filter(({ species }) => species.length > 0).map(p => p.amounts)), 6);
        expect([...families.keys()].sort((a, b) => a - b)).toEqual([815, 186803, 216572]);
    });

    it("divides the amounts over the other ranks too", async () => {
        // One peptide of the family 186803 now also matches the family 216572, so only its phylum is known
        const shared = madeUpStudy.peptides.find(({ species, family }) => species.length === 0 && family === 186803)!;
        const taxa = [...shared.matches.map(([taxon]) => taxon), 853];
        mockStudyApi({ [shared.sequence]: { taxa_fa: [{ taxa, annotations: [] }] } });

        const { peptides, species, families, higherTaxa, otherRanks: { genus, phylum } } = await analyse();

        expect([...genus.keys()].sort((a, b) => a - b)).toEqual([816, 841, 1263, 909656]);
        // The genus 1263 has no known species, but it has the peptides of which all taxa are in it
        const genusOf = (taxon: number) => madeUpStudy.taxa.find(({ id }) => id === taxon)!.genus;
        const ofGenus = madeUpStudy.peptides.filter(({ species, matches }) =>
            species.length === 0 && matches.every(([taxon]) => genusOf(taxon) === 1263));
        expect(sum([genus.get(1263)!])).toBeCloseTo(sum(ofGenus.map(({ amounts }) => amounts)), 6);
        expect([...phylum.keys()].sort((a, b) => a - b)).toEqual([976, 1239]);
        expect(phylum.get(976)).toEqual(families.get(815));
        expect(sum([phylum.get(1239)!]))
            .toBeCloseTo(sum([families.get(186803)!, families.get(216572)!, shared.amounts]), 6);

        // The analysis of the pathways needs the ranks too, of the species and of every peptide without one
        expect(peptides.find(({ sequence }) => sequence === shared.sequence)!.higherTaxa).toMatchObject({ genus: 0, phylum: 1239 });
        expect([...higherTaxa.keys()]).toEqual([...species.keys()]);
        expect([...higherTaxa.values()].map(({ genus }) => genus).every(id => [816, 841, 909656].includes(id))).toBe(true);
        expect(peptides.every(({ species, higherTaxa }) => (species.length === 0) === Boolean(higherTaxa))).toBe(true);
    });

    it("leaves animals out of the other ranks of the microbes, also when only their family is known", async () => {
        // One family is now of animals, with peptides without a species. One of them also matches a microbe
        const ofFamily = madeUpStudy.taxa.filter(({ family }) => family === 186803).map(({ id }) => id);
        const animals = Object.fromEntries(ofFamily.map(id => [id, { kingdom: 33208, phylum: 7711 }]));
        const isUnnamed = ({ species, family }: { species: number[], family: number }) => species.length === 0 && family === 186803;
        const shared = madeUpStudy.peptides.find(isUnnamed)!;
        const taxa = [...shared.matches.map(([taxon]) => taxon), 853];
        mockStudyApi({ [shared.sequence]: { taxa_fa: [{ taxa, annotations: [] }] } }, [], animals);

        const { peptides, families, otherRanks, otherRanksOfAll } = await analyse();

        expect(peptides.filter(peptide => isUnnamed(peptide) && peptide.isAnimalOrPlant)).not.toEqual([]);
        expect([...otherRanks.phylum.keys()].sort((a, b) => a - b)).toEqual([976, 1239]);
        expect(peptides.find(({ sequence }) => sequence === shared.sequence)!.higherTaxa!.phylum).toBe(0);
        expect(otherRanksOfAll.phylum.get(7711)).toEqual(families.get(186803));
    });

    it("counts no peptide as a microbe that fits animals and plants only, also without a family", async () => {
        const shared = madeUpStudy.peptides.find(({ species, family }) => species.length === 0 && family === 186803)!;
        // Of two animals without a family. The second one is only in this test
        const sheep = { kingdom: 33208, family: 0 };
        mockStudyApi({ [shared.sequence]: { taxa_fa: [{ taxa: [853, 1264], annotations: [] }] } }, [], { 853: sheep, 1264: sheep });

        const { peptides, totals, microbes } = await analyse();

        expect(peptides.find(({ sequence }) => sequence === shared.sequence))
            .toMatchObject({ species: [], family: 0, isAnimalOrPlant: true });
        expect(sum([totals]) - sum([microbes]))
            .toBeCloseTo(sum(peptides.filter(({ isAnimalOrPlant }) => isAnimalOrPlant).map(({ amounts }) => amounts)), 6);
    });

    it("tells how much of every sample comes from microbes, and how many peptides point to a species alone", async () => {
        // The species 166486 and the family 216572, of which no species is known, are animals here
        const animal = { kingdom: 33208 };
        mockStudyApi({}, [], {
            166486: { ...animal, family: 9604, genus: 9605 }, 853: animal, 1264: animal, 1265: animal, 40518: animal
        });

        const {
            species, families, totals, microbes, animalsAndPlants, ownPeptides, otherRanks, otherRanksOfAll
        } = await analyse();

        expect([...animalsAndPlants].sort((a, b) => a - b)).toEqual([9604, 166486, 216572]);
        totals.forEach((total, sample) => {
            expect(total).toBeCloseTo(sum(madeUpStudy.peptides.map(({ amounts }) => [amounts[sample]])), 6);
            expect(microbes[sample]).toBeCloseTo(total - families.get(9604)![sample] - families.get(216572)![sample], 6);
        });
        // The genus of the animal 166486
        expect([otherRanks, otherRanksOfAll].map(({ genus }) => genus.has(9605))).toEqual([false, true]);
        expect(otherRanksOfAll.genus.get(9605)).toEqual(species.get(166486));
        const pointingTo = (id: number) => madeUpStudy.peptides.filter(({ matches }) =>
            matches.every(([taxon]) => madeUpStudy.taxa.find(taxa => taxa.id === taxon)!.species === id)).length;
        expect(ownPeptides).toEqual(new Map([...species.keys()].map(id => [id, pointingTo(id)])));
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

    it("tells how much was measured, also of peptides without a match", async () => {
        mockStudyApi();

        const { totals, measured } = await analyse({
            samples: [...studySamples()].map(sample => new Map([...sample, ["NEVERMATCHED", 2], ["TINY", 4]]))
        });

        const unmatched = sum(madeUpStudy.nearMisses.map(({ amounts }) => amounts));
        expect(sum([measured])).toBeCloseTo(sum([totals]) + unmatched + 2 * totals.length, 6);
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

    /** The steps of an analysis, each with its place and its counts. */
    const progressOf = async (input: Partial<StudyInput>) => {
        const messages: StudyProgress[] = [];
        await analyse(input, progress => messages.push(progress));
        return messages.map(({ step, number, steps, count }) =>
            [`${number} of ${steps}`, step, count && `${count.done} of ${count.total}`]);
    };

    it("tells which step it is at, and how much of it is done", async () => {
        mockStudyApi();

        expect(await progressOf({})).toEqual([
            ["1 of 4", "matches", "0 of 252"],
            ["1 of 4", "matches", "252 of 252"],
            ["2 of 4", "nearMisses", "0 of 5"],
            ["2 of 4", "nearMisses", "5 of 5"],
            ["3 of 4", "taxa", `0 of ${madeUpStudy.taxa.length}`],
            ["3 of 4", "taxa", `${madeUpStudy.taxa.length} of ${madeUpStudy.taxa.length}`],
            ["4 of 4", "calculation", undefined]
        ]);
    });

    it("tells about the step that a filter adds, but not about steps without work", async () => {
        const { sequence } = peptide;
        mockStudyApi({}, [sequence]);

        expect(await progressOf({ filter: { taxa: [2] }, samples: [sequence] })).toEqual([
            ["1 of 5", "matches", "0 of 1"],
            ["1 of 5", "matches", "1 of 1"],
            ["2 of 5", "matchesOutsideFilter", "0 of 1"],
            ["2 of 5", "matchesOutsideFilter", "1 of 1"],
            ["5 of 5", "calculation", undefined]
        ]);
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
        // A peptide that is left out is not one without a match either
        expect(sum([all.measured]) - sum([filtered.measured])).toBeCloseTo(sum([peptide.amounts]), 6);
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
