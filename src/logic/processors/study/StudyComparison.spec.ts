import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { madeUpStudy, mockStudyApi, STUDY_API, studySamples } from "../../../../tests/unit/studyApi";
import { analyseStudy } from "./StudyAnalysis";
import type { Study } from "./StudyAnalysis";
import { compareStudy } from "./StudyComparison";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

/** The values with the precision of the expected ones. */
const rounded = <T extends { change: number, pValue: number, correctedPValue?: number }>(
    { change, pValue, correctedPValue: _, ...rest }: T
) => ({ ...rest, change: change.toFixed(3), pValue: pValue.toPrecision(4) });
const byPValue = (a: { pValue: number }, b: { pValue: number }) => a.pValue - b.pValue;

describe("compareStudy", () => {
    let study: Study;

    beforeAll(async () => {
        mockStudyApi();
        study = await analyseStudy({
            samples: studySamples(), filterDuplicates: false, equate: true, tryptic: false, useCrap: false,
            baseUrl: STUDY_API
        });
    });
    afterAll(() => vi.unstubAllGlobals());

    it("finds the families that change", () => {
        const { families } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });

        expect(families.map(({ share: _, isConfirmed: __, ...family }) => rounded(family))).toEqual(madeUpStudy.families.map(rounded));
    });

    it("finds the species that change", () => {
        const { species } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });

        expect(species.filter(({ isClear }) => isClear).map(({ key }) => key)).toEqual([166486, 821]);
    });

    it("finds what changes at the other ranks, for each rank apart", () => {
        const { families, familiesNextToMiddle, otherRanks: { genus, phylum } } = compareStudy({
            // These are the numbers of the families, so that the answers are known
            study: { ...study, otherRanks: { ...study.otherRanks, genus: study.families } }, first: [0, 1, 2], second: [3, 4, 5]
        });

        expect(genus).toEqual({ changes: families, nextToMiddle: familiesNextToMiddle });
        expect(phylum.changes.map(({ key }) => key).sort((a, b) => a - b)).toEqual([976, 1239]);
        expect(phylum.nextToMiddle).toHaveLength(2);
    });

    it("compares microbes as a share of all microbes, without animals and plants", () => {
        const input = { first: [0, 1, 2], second: [3, 4, 5] };
        const withoutFamily = { ...study, families: new Map([...study.families].filter(([id]) => id !== 815)) };
        const microbes = study.totals.map((total, sample) => total - study.families.get(815)![sample]);

        const { families, familiesNextToMiddle, organisms } = compareStudy({
            study: { ...study, animalsAndPlants: new Set([815]), microbes }, ...input
        });

        expect(families.map(({ key }) => key)).not.toContain(815);
        expect(familiesNextToMiddle.map(({ key }) => key)).not.toContain(815);
        expect(families).toEqual(compareStudy({ study: { ...withoutFamily, microbes }, ...input }).families);
        const ofWholeSample = compareStudy({ study, ...input }).families;
        expect(families[0].share).toBeGreaterThan(ofWholeSample.find(({ key }) => key === families[0].key)!.share);
        // All organisms together are a share of the whole sample, with the animals and plants
        expect(organisms.family).toEqual(ofWholeSample);
    });

    it("compares only the annotations when a sample has no microbes", () => {
        const microbes = study.microbes.with(4, 0);

        const comparison = compareStudy({ study: { ...study, microbes }, first: [0, 1, 2], second: [3, 4, 5] });

        expect(comparison).toMatchObject({ species: [], families: [], familiesNextToMiddle: [] });
        expect(comparison.otherRanks.phylum).toEqual({ changes: [], nextToMiddle: [] });
        expect(comparison.annotations.EC).not.toEqual([]);
    });

    it("finds the annotations that change more than their family, for each kind apart", () => {
        const { annotations } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });

        for (const kind of ["EC", "GO", "IPR"] as const) {
            const expected = madeUpStudy.beyondFamily.filter(({ annotation }) => annotation.startsWith(kind));
            expect(annotations[kind].map(({ peptides: _, familyChange: __, isConfirmed: ___, ...change }) => rounded(change)))
                .toEqual(expected.sort(byPValue).map(rounded));
        }
    });

    it("does not take the peptides without a family for a family", () => {
        const peptides = study.peptides.map(peptide => ({ ...peptide, family: 0 }));

        const { annotations } = compareStudy({ study: { ...study, peptides }, first: [0, 1, 2], second: [3, 4, 5] });

        expect(annotations).toEqual({ EC: [], GO: [], IPR: [], KEGG: [] });
    });

    it("puts the clear annotations together that are on the same peptides", () => {
        const { annotations, proteins } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });
        const clear = Object.values(annotations).flat().filter(({ isClear }) => isClear);

        const together = proteins.flatMap(({ family, functions }) => functions.map(({ annotation }) => [family, annotation]));
        expect(together.sort()).toEqual(clear.map(({ family, annotation }) => [family, annotation]).sort());
        expect(clear).not.toEqual([]);
    });

    it("compares the pathways too, when it has them", () => {
        const enzymes = ["9.9.9.1", "9.9.9.2", "9.9.9.3"];
        const peptides = study.peptides.map((peptide, i) => ({ ...peptide, annotations: [`EC:${enzymes[i % 3]}`] }));
        const pathways = new Map(enzymes.map(enzyme => [enzyme, ["map1"]]));

        const { annotations, pathways: ofAllMicrobes, makers } = compareStudy({
            study: { ...study, peptides }, first: [0, 1, 2], second: [3, 4, 5], pathways
        });

        expect(new Set(annotations.KEGG.map(({ annotation }) => annotation))).toEqual(new Set(["KEGG:map1"]));
        expect(ofAllMicrobes.tested).toBe(1);
        expect(makers.pathways.map(({ key }) => key)).toEqual(["KEGG:map1"]);
    });

    it("has no pathways when a sample has no microbes", () => {
        const peptides = study.peptides.map(({ amounts, ...peptide }) =>
            ({ ...peptide, amounts: amounts.map((amount, sample) => sample === 4 ? 0 : amount) }));

        const { pathways, makers } = compareStudy({ study: { ...study, peptides }, first: [0, 1, 2], second: [3, 4, 5] });

        expect(pathways).toEqual({ tested: 0, reasons: [] });
        expect(makers).toEqual({ pathways: [], species: [], families: [] });
    });

    it("does not test the annotations of animals and plants", () => {
        const { annotations } = compareStudy({
            study: { ...study, animalsAndPlants: new Set([815]) }, first: [0, 1, 2], second: [3, 4, 5]
        });

        expect(Object.values(annotations).flat().map(({ family }) => family)).not.toContain(815);
        expect(annotations.EC).not.toEqual([]);
    });

    it("does not compare the annotations of a family that changes more than 5 times as a part of the microbes", () => {
        const input = { first: [0, 1, 2], second: [3, 4, 5] };
        const { annotations: { EC } } = compareStudy({ study, ...input });
        const family = EC[0].family;
        const withChange = (times: number) => ({
            ...study,
            families: new Map([
                ...study.families, [family, study.microbes.map((all, i) => all * (i < 3 ? 0.05 : 0.05 * times))]
            ])
        });

        const { annotations, familiesLeftOut } = compareStudy({ study: withChange(6), ...input });
        expect(familiesLeftOut).toEqual([{ family, change: expect.closeTo(Math.log2(6), 5) }]);
        expect(annotations.EC.map(change => change.family)).not.toContain(family);
        expect(annotations.EC.length).toBeGreaterThan(0);
        expect(compareStudy({ study: withChange(4.5), ...input }).familiesLeftOut).toEqual([]);
        // More of the host is no change of the microbes
        const tenth = (amounts: Float64Array) => amounts.map((all, i) => i < 3 ? all / 10 : all);
        const families = new Map([...study.families].map(([id, amounts]) => [id, tenth(amounts)]));
        const withHost = { ...study, families, microbes: tenth(study.microbes) };
        expect(compareStudy({ study: withHost, ...input }).familiesLeftOut).toEqual([]);
        // Without microbes in a sample, it is a part of the whole sample
        const withoutMicrobes = { ...withChange(6), microbes: study.microbes.with(4, 0) };
        expect(compareStudy({ study: withoutMicrobes, ...input }).familiesLeftOut).toHaveLength(1);
    });

    it("does not name a family with too few peptides to compare", () => {
        const [{ family }] = study.peptides.filter(({ family }) => family !== 0);
        const families = new Map([[family, study.microbes.map((all, i) => i < 3 ? 0.5 * all : 0)]]);
        const own = study.peptides.filter(peptide => peptide.family === family);
        const unseen = { ...own[0], amounts: new Float64Array(own[0].amounts.length) };
        const leftOutWith = (count: number) => compareStudy({
            study: { ...study, families, peptides: [...Array.from({ length: count }, () => own[0]), unseen] },
            first: [0, 1, 2], second: [3, 4, 5]
        }).familiesLeftOut;

        expect(leftOutWith(50)).toEqual([{ family, change: -Infinity }]);
        expect(leftOutWith(49)).toEqual([]);
    });

    it("gives the opposite changes when the groups are swapped", () => {
        const { families: [first] } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });
        const { families: [swapped] } = compareStudy({ study, first: [3, 4, 5], second: [0, 1, 2] });

        expect(swapped.key).toBe(first.key);
        expect(swapped.change).toBeCloseTo(-first.change, 10);
    });
});
