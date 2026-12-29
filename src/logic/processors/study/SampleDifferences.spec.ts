import { describe, expect, it, vi } from "vitest";
import { HALLII, HUMAN, LACHNO, peptides, PRAUSNITZII, studyOf } from "../../../../tests/unit/studyReport";
import { pairsOfSamples, sampleDifferences } from "./SampleDifferences";
import type { SampleDifferences } from "./SampleDifferences";
import { compareStudy } from "./StudyComparison";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const row = (...amounts: number[]) => new Float64Array(amounts);
const FIRST = [0, 1, 2], SECOND = [3, 4, 5];
const rounded = (distances: number[][]) => distances.map(line => line.map(distance => Number(distance.toFixed(4))));

describe("sampleDifferences", () => {
    it("gives the part that every two samples do not have in common", () => {
        const { distances } = sampleDifferences([row(1, 30, 0), row(1, 10, 5), row(2, 0, 0)], [0], [1, 2])!;

        // Shares of 1/4, 1/4 and 1/2, then 3/4, 1/4 and 0, then 0, 1 and 0
        expect(rounded(distances)).toEqual([[0, 0.5, 0.75], [0.5, 0, 0.75], [0.75, 0.75, 0]]);
    });

    it("puts the samples of the first group first, wherever they are", () => {
        const rows = [row(1, 0, 1, 1), row(0, 1, 0, 1)];

        expect(rounded(sampleDifferences(rows, [1, 3], [2, 0])!.distances))
            .toEqual([[0, 0.5, 1, 1], [0.5, 0, 0.5, 0.5], [1, 0.5, 0, 0], [1, 0.5, 0, 0]]);
    });

    it("gives nothing when a sample is empty", () => {
        expect(sampleDifferences([row(1, 0)], [0], [1])).toBeUndefined();
        expect(sampleDifferences([], [0], [1])).toBeUndefined();
    });
});

describe("studyDifferences", () => {
    const pathways = new Map([["9.9.9.1", ["map1"]], ["9.9.9.2", ["map1"]], ["9.9.9.3", ["map1"]],
        ["8.8.8.1", ["map2"]], ["8.8.8.2", ["map2"]], ["8.8.8.3", ["map2"]]]);

    it("compares the microbes, with one unknown species per family", () => {
        const study = studyOf(
            peptides(1, PRAUSNITZII, [50, 50, 50, 25, 25, 25]), peptides(1, HALLII, [25, 25, 25, 25, 25, 25]),
            peptides(1, LACHNO, [25, 25, 25, 50, 50, 50]), peptides(1, HUMAN, [0, 0, 900, 0, 0, 0]),
            // This one can come from any microbe
            peptides(1, LACHNO, [0, 900, 0, 0, 0, 0]).map(peptide => ({ ...peptide, family: 0 }))
        );

        const { species, pathways: byPathway } = compareStudy({ study, first: FIRST, second: SECOND, pathways }).differences;

        expect(rounded(species!.distances)[0]).toEqual([0, 0, 0, 0.25, 0.25, 0.25]);
        expect(species!.explained).toBeCloseTo(1, 10);
        expect(byPathway).toBeUndefined();
    });

    it("compares the pathways too", () => {
        const study = studyOf(
            ...["9.9.9.1", "9.9.9.2", "9.9.9.3"].map(code => peptides(1, HALLII, [3, 3, 3, 1, 1, 1], `EC:${code}`)),
            ...["8.8.8.1", "8.8.8.2", "8.8.8.3"].map(code => peptides(1, HALLII, [1, 1, 1, 3, 3, 3], `EC:${code}`))
        );

        const { species, pathways: byPathway } = compareStudy({ study, first: FIRST, second: SECOND, pathways }).differences;

        expect(rounded(byPathway!.distances)[0]).toEqual([0, 0, 0, 0.5, 0.5, 0.5]);
        expect(species).toMatchObject({ explained: 0, pValue: 1 });
    });
});

describe("pairsOfSamples", () => {
    const differences = (pValue: number, between: number): SampleDifferences => ({
        distances: [[0, 0.1, between, 0.5], [0.1, 0, 0.6, 0.7], [between, 0.6, 0, 0.3], [0.5, 0.7, 0.3, 0]],
        pValue, explained: 0.5, ways: 3, tried: 0
    });

    it("splits the pairs of the same group from those of different groups", () => {
        const { same, different } = pairsOfSamples(differences(0.01, 0.4), 2);

        expect(same.pairs).toEqual([{ samples: [0, 1], distance: 0.1 }, { samples: [2, 3], distance: 0.3 }]);
        expect(same.middle).toBeCloseTo(0.2, 10);
        expect(different.pairs.map(({ samples }) => samples)).toEqual([[0, 2], [0, 3], [1, 2], [1, 3]]);
        expect(different.middle).toBeCloseTo(0.55, 10);
    });

    it("is only clear when it is rare, and the groups differ more than their samples", () => {
        expect(pairsOfSamples(differences(0.05, 0.4), 2)).toMatchObject({ isClear: true, isChance: false });
        expect(pairsOfSamples(differences(0.051, 0.4), 2)).toMatchObject({ isClear: false, isChance: true });
        const reversed = {
            ...differences(0.01, 0),
            distances: [[0, 0.9, 0.1, 0.1], [0.9, 0, 0.1, 0.1], [0.1, 0.1, 0, 0.9], [0.1, 0.1, 0.9, 0]]
        };
        expect(pairsOfSamples(reversed, 2)).toMatchObject({ isClear: false, isChance: false });
    });
});
