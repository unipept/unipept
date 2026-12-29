import { describe, expect, it } from "vitest";
import { emptyStudy, noOtherRanks } from "../../../../tests/unit/noOtherRanks";
import { combineSamples } from "./CombinedSamples";
import type { Study } from "./StudyAnalysis";

const amounts = (...values: number[]) => Float64Array.of(...values);
const rowPerRank = <T extends string>(ranks: Record<T, unknown>) => Object.fromEntries(
    Object.keys(ranks).map((rank, i) => [rank, new Map([[i, amounts(i, 1, 2, 3, 4)]])])
) as Record<T, Map<number, Float64Array>>;
const study: Study = {
    ...emptyStudy(),
    peptides: [
        { sequence: "AALTER", species: [817], family: 815, annotations: ["EC:1.1.1.1"], isAnimalOrPlant: false, amounts: amounts(1, 2, 4, 8, 16) },
        { sequence: "MDGTEYIIVK", species: [], family: 0, annotations: [], isAnimalOrPlant: false, amounts: amounts(0, 3, 0, 5, 0) }
    ],
    nearMisses: new Map([["PEPTLDE", []]]),
    species: new Map([[817, amounts(1, 2, 4, 8, 16)]]),
    families: new Map([[815, amounts(1, 2, 4, 8, 16)]]),
    otherRanks: rowPerRank(noOtherRanks()),
    otherRanksOfAll: rowPerRank(noOtherRanks()),
    totals: amounts(1, 5, 4, 13, 16),
    measured: amounts(2, 6, 5, 14, 17),
    microbes: amounts(1, 4, 3, 12, 15)
};

/** All lists of amounts in a study, whatever part they are in. */
const rowsOf = (value: unknown): Float64Array[] => {
    if (value instanceof Float64Array) {
        return [value];
    }
    return value && typeof value === "object"
        ? (value instanceof Map ? [...value.values()] : Object.values(value)).flatMap(rowsOf)
        : [];
};

describe("combineSamples", () => {
    it("gives the first sample of each set the amounts of all of them, in every part of the study", () => {
        const before = structuredClone(study);

        const combined = combineSamples(study, [[0, 2], [1, 3]]);

        expect(rowsOf(combined).map(row => [row[0], row[1], row[4]]))
            .toEqual(rowsOf(study).map(row => [row[0] + row[2], row[1] + row[3], row[4]]));
        expect(combined.peptides[0]).toMatchObject({ sequence: "AALTER", species: [817], annotations: ["EC:1.1.1.1"] });
        expect(study).toEqual(before);
    });
});
