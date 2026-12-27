import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { madeUpStudy, mockStudyApi, STUDY_API, studySamples } from "../../../../tests/unit/studyApi";
import { analyseStudy } from "./StudyAnalysis";
import type { Study } from "./StudyAnalysis";
import { compareStudy } from "./StudyComparison";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

/** The values with the precision of the expected ones. */
const rounded = <T extends { change: number, pValue: number }>({ change, pValue, ...rest }: T) =>
    ({ ...rest, change: change.toFixed(3), pValue: pValue.toPrecision(4) });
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

        expect(families.map(({ share: _, ...family }) => rounded(family))).toEqual(madeUpStudy.families.map(rounded));
    });

    it("finds the species that change", () => {
        const { species } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });

        expect(species.filter(({ isClear }) => isClear).map(({ key }) => key)).toEqual([166486, 821]);
    });

    it("finds the annotations that change more than their family, for each kind apart", () => {
        const { annotations } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });

        for (const kind of ["EC", "GO", "IPR"] as const) {
            const expected = madeUpStudy.beyondFamily.filter(({ annotation }) => annotation.startsWith(kind));
            expect(annotations[kind].map(({ peptides: _, familyChange: __, ...change }) => rounded(change)))
                .toEqual(expected.sort(byPValue).map(rounded));
        }
    });

    it("does not take the peptides without a family for a family", () => {
        const peptides = study.peptides.map(peptide => ({ ...peptide, family: 0 }));

        const { annotations } = compareStudy({ study: { ...study, peptides }, first: [0, 1, 2], second: [3, 4, 5] });

        expect(annotations).toEqual({ EC: [], GO: [], IPR: [] });
    });

    it("gives the opposite changes when the groups are swapped", () => {
        const { families: [first] } = compareStudy({ study, first: [0, 1, 2], second: [3, 4, 5] });
        const { families: [swapped] } = compareStudy({ study, first: [3, 4, 5], second: [0, 1, 2] });

        expect(swapped.key).toBe(first.key);
        expect(swapped.change).toBeCloseTo(-first.change, 10);
    });
});
