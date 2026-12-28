import { describe, expect, it } from "vitest";
import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { Study } from "./StudyAnalysis";
import { largestClearChanges, studyParts } from "./StudyParts";
import { noOtherRanks } from "../../../../tests/unit/noOtherRanks";

const row = (...amounts: number[]) => new Float64Array(amounts);

/** Four samples of 100, of which the first has 50 of microbes and the last none. */
const study: Study = {
    peptides: [],
    nearMisses: new Map(),
    species: new Map([[817, row(10, 20, 0, 0)], [9606, row(50, 20, 0, 100)], [853, row(30, 60, 100, 0)], [562, row(0, 0, 0, 0)]]),
    families: new Map([[815, row(20, 20, 0, 0)], [216572, row(30, 60, 100, 0)], [9604, row(50, 20, 0, 100)]]),
    otherRanks: { ...noOtherRanks(), genus: new Map([[816, row(20, 20, 0, 0)], [216851, row(30, 60, 100, 0)]]) },
    otherRanksOfAll: { ...noOtherRanks(), genus: new Map([[9605, row(50, 20, 0, 100)], [216851, row(30, 60, 100, 0)]]) },
    ownPeptides: new Map(),
    animalsAndPlants: new Set([9606, 9604]),
    totals: row(100, 100, 100, 100),
    measured: row(100, 100, 100, 100),
    microbes: row(50, 80, 100, 0)
};

describe("studyParts", () => {
    it("gives the share that every microbe has of all microbes, the largest one first", () => {
        const { species, families, otherRanks } = studyParts(study, [0, 1], [2]);

        expect(species).toEqual([
            { id: 853, first: [0.6, 0.75], second: [1], averages: [0.675, 1] },
            { id: 817, first: [0.2, 0.25], second: [0], averages: [0.225, 0] }
        ]);
        expect(families.map(({ id, first }) => [id, first])).toEqual([[216572, [0.6, 0.75]], [815, [0.4, 0.25]]]);
        expect(otherRanks.genus.map(({ id, first }) => [id, first])).toEqual([[216851, [0.6, 0.75]], [816, [0.4, 0.25]]]);
        expect(otherRanks.phylum).toEqual([]);
    });

    it("gives the share of animals, plants and all microbes in the whole sample", () => {
        const { animalsAndPlants, microbes } = studyParts(study, [0, 1], [2]);

        expect(animalsAndPlants).toEqual({
            species: [{ id: 9606, first: [0.5, 0.2], second: [0], averages: [0.35, 0] }],
            families: [{ id: 9604, first: [0.5, 0.2], second: [0], averages: [0.35, 0] }]
        });
        expect(microbes).toMatchObject({ first: [0.5, 0.8], second: [1] });
    });

    it("gives the share of every organism in the whole sample", () => {
        const { organisms } = studyParts(study, [0, 1], [2]);

        expect(Object.keys(organisms)).toEqual(["species", "family", ...OTHER_RANKS]);
        expect(organisms.species.map(({ id, first }) => [id, first])).toEqual([
            [853, [0.3, 0.6]], [9606, [0.5, 0.2]], [817, [0.1, 0.2]]
        ]);
        expect(organisms.genus.map(({ id, first }) => [id, first])).toEqual([[216851, [0.3, 0.6]], [9605, [0.5, 0.2]]]);
    });

    it("gives no share of microbes in a sample without them", () => {
        const { species, animalsAndPlants } = studyParts(study, [0], [3]);

        expect(species.map(({ second }) => second)).toEqual([[0], [0]]);
        expect(animalsAndPlants.species[0].second).toEqual([1]);
    });
});

describe("largestClearChanges", () => {
    const taxon = (id: number, first: number, second: number, isClear?: boolean) => ({
        id, first: [first], second: [second], averages: [first, second] as [number, number],
        change: isClear === undefined ? undefined : { isClear }
    });

    it("finds what gains and loses the largest share, not what changes the most times", () => {
        const { growth, loss } = largestClearChanges([
            taxon(1, 0.46, 0.7, true), taxon(2, 0.004, 0.05, true), taxon(3, 0.2, 0.03, true), taxon(4, 0.02, 0.001, true)
        ]);

        expect([growth?.id, loss?.id]).toEqual([1, 3]);
    });

    it("leaves out changes that are not clear or not tested", () => {
        expect(largestClearChanges([taxon(1, 0.1, 0.9, false), taxon(2, 0.9, 0.1)])).toEqual({});
    });
});
