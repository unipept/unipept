import * as d3 from "d3";
import { describe, expect, it } from "vitest";
import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { Study } from "./StudyAnalysis";
import { changesFirst, largestClearChanges, NAMED_PARTS, namedParts, restOf, studyParts } from "./StudyParts";
import { noOtherRanks } from "../../../../tests/unit/noOtherRanks";

const row = (...amounts: number[]) => new Float64Array(amounts);

/** Four samples of 100, of which the first has 60 of microbes and the last none. */
const study: Study = {
    peptides: [
        { sequence: "AALTER", species: [], family: 815, annotations: [], isAnimalOrPlant: false, amounts: row(10, 0, 0, 0) },
        { sequence: "MDGTEYIIVK", species: [], family: 9604, annotations: [], isAnimalOrPlant: true, amounts: row(20, 0, 0, 0) },
        { sequence: "GGILAK", species: [], family: 0, annotations: [], isAnimalOrPlant: false, amounts: row(10, 0, 0, 0) },
        { sequence: "VVDLEK", species: [853], family: 216572, annotations: [], isAnimalOrPlant: false, amounts: row(0, 60, 100, 0) }
    ],
    nearMisses: new Map(),
    species: new Map([[817, row(10, 20, 0, 0)], [9606, row(50, 20, 0, 100)], [853, row(30, 60, 100, 0)], [562, row(0, 0, 0, 0)]]),
    families: new Map([[815, row(20, 20, 0, 0)], [216572, row(30, 60, 100, 0)], [9604, row(50, 20, 0, 100)]]),
    otherRanks: { ...noOtherRanks(), genus: new Map([[816, row(20, 20, 0, 0)], [216851, row(30, 60, 100, 0)]]) },
    otherRanksOfAll: { ...noOtherRanks(), genus: new Map([[9605, row(50, 20, 0, 100)], [216851, row(30, 60, 100, 0)]]) },
    higherTaxa: new Map(), ownPeptides: new Map(),
    animalsAndPlants: new Set([9606, 9604]),
    totals: row(100, 100, 100, 100),
    measured: row(200, 100, 125, 100),
    microbes: row(60, 80, 100, 0)
};

describe("studyParts", () => {
    it("gives the share that every microbe has of all microbes, the largest one first", () => {
        const { species, families, otherRanks } = studyParts(study, [0, 1], [2]);

        expect(species).toEqual([
            { id: 853, first: [0.5, 0.75], second: [1], averages: [0.625, 1] },
            { id: 817, first: [10 / 60, 0.25], second: [0], averages: [(10 / 60 + 0.25) / 2, 0] }
        ]);
        expect(families.map(({ id, first }) => [id, first])).toEqual([[216572, [0.5, 0.75]], [815, [20 / 60, 0.25]]]);
        expect(otherRanks.genus.map(({ id, first }) => [id, first])).toEqual([[216851, [0.5, 0.75]], [816, [20 / 60, 0.25]]]);
        expect(otherRanks.phylum).toEqual([]);
    });

    it("gives the share of animals, plants and all microbes in the whole sample", () => {
        const { animalsAndPlants, microbes } = studyParts(study, [0, 1], [2]);

        expect(animalsAndPlants).toEqual({
            species: [{ id: 9606, first: [0.5, 0.2], second: [0], averages: [0.35, 0] }],
            families: [{ id: 9604, first: [0.5, 0.2], second: [0], averages: [0.35, 0] }]
        });
        expect(microbes).toMatchObject({ first: [0.6, 0.8], second: [1] });
    });

    it("gives the share of every organism in the whole sample", () => {
        const { organisms } = studyParts(study, [0, 1], [2]);

        expect(Object.keys(organisms)).toEqual(["species", "family", ...OTHER_RANKS, "domain"]);
        expect(organisms.species.map(({ id, first }) => [id, first])).toEqual([
            [853, [0.3, 0.6]], [9606, [0.5, 0.2]], [817, [0.1, 0.2]]
        ]);
        expect(organisms.genus.map(({ id, first }) => [id, first])).toEqual([[216851, [0.3, 0.6]], [9605, [0.5, 0.2]]]);
    });

    it("gives the share without a match or a species, and the families that are known", () => {
        const { unrecognised } = studyParts(study, [0, 1], [2]);

        expect(unrecognised).toMatchObject({
            match: { first: [0.5, 0], second: [0.2] },
            species: { first: [20 / 60, 0], second: [0] }
        });
        // Not the family of a person
        expect(unrecognised.families.map(({ id, first }) => [id, first])).toEqual([[815, [10 / 60, 0]]]);
    });

    it("gives no share of microbes in a sample without them", () => {
        const { species, animalsAndPlants } = studyParts(study, [0], [3]);

        expect(species.map(({ second }) => second)).toEqual([[0], [0]]);
        expect(animalsAndPlants.species[0].second).toEqual([1]);
    });
});

describe("restOf", () => {
    it("gives what is left of every sample next to the parts, and never less than nothing", () => {
        const half = { first: [0.5, 0.7], second: [0.6], averages: [0.6, 0.6] as [number, number] };

        const { first, second, averages } = restOf([half, { ...half, first: [0.25, 0.3 + 1e-12] }]);

        expect([first, second]).toEqual([[0.25, 0], [0]]);
        expect(averages).toEqual([0.125, 0]);
    });
});

describe("namedParts", () => {
    it("divides all measured peptides by how well we know them", () => {
        const { first, second } = namedParts(studyParts(study, [0, 1], [2]));

        // Half of the peptides has no match, and 60% of the other half is of microbes: 2/3, 1/6 and 1/6 of these
        expect(NAMED_PARTS.map(part => first[0][part])).toEqual([0.2, 0.05, 0.05, 0.2, 0.5].map(share => expect.closeTo(share, 10)));
        [...first, ...second].forEach(sample => expect(d3.sum(NAMED_PARTS, part => sample[part])).toBeCloseTo(1, 10));
    });

    it("does not need the family of a known species", () => {
        const parts = studyParts({
            ...study, families: new Map([...study.families].filter(([id]) => id !== 216572))
        }, [0, 1], [2]);

        expect(NAMED_PARTS.map(part => namedParts(parts).first[0][part]))
            .toEqual([0.2, 0.05, 0.05, 0.2, 0.5].map(share => expect.closeTo(share, 10)));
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

describe("changesFirst", () => {
    it("starts with the clear changes, the largest one first, and keeps the order of the others", () => {
        const row = (name: string, averages: [number, number], isClear?: boolean) =>
            ({ name, averages, change: isClear === undefined ? undefined : { isClear } });
        const rows = [
            row("large", [0.4, 0.1], false), row("untested", [0.3, 0.3]), row("less", [0.2, 0.05], true), row("more", [0.01, 0.2], true)
        ];
        expect(changesFirst(rows).map(({ name }) => name)).toEqual(["more", "less", "large", "untested"]);
    });
});
