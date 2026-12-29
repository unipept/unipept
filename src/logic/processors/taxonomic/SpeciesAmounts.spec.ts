import { describe, expect, it } from "vitest";
import { speciesAmounts } from "./SpeciesAmounts";

/** The amounts per species of peptides that are given as their species, their amount in each sample and their sequence. */
const amountsOf = (...peptides: [species: number[], amounts: number[], sequence?: string][]) => {
    const result = speciesAmounts(peptides.map(([species, amounts, sequence = "AAGK"]) =>
        ({ sequence, species, amounts: Float64Array.from(amounts) })));
    return Object.fromEntries([...result].map(([species, amounts]) => [species, [...amounts]]));
};

describe("speciesAmounts", () => {
    it("divides a shared peptide by the average amount of the own peptides of its species", () => {
        // On average 30 for species 1 and 10 for species 2, so species 1 gets three quarters of the 100
        expect(amountsOf([[1], [20]], [[1], [40]], [[2], [10]], [[1, 2], [100]])).toEqual({
            1: [60 + 75],
            2: [10 + 25]
        });
    });

    it("divides a peptide that three species share, also when some have no own amount in the sample", () => {
        expect(amountsOf([[1], [2, 0]], [[3], [1, 0]], [[4], [5, 5]], [[1, 2, 3], [9, 9]])).toEqual({
            1: [2 + 6, 3],
            2: [0, 3],
            3: [1 + 3, 3],
            4: [5, 5]
        });
    });

    it("counts an own peptide that is not in the sample in the average", () => {
        // On average 3 for species 1 and 9 for species 2
        expect(amountsOf([[1], [6]], [[1], [0]], [[2], [9]], [[1, 2], [12]])).toEqual({ 1: [6 + 3], 2: [9 + 9] });
    });

    it("divides every sample on its own", () => {
        expect(amountsOf([[1], [3, 1]], [[2], [1, 3]], [[1, 2], [4, 4]])).toEqual({
            1: [3 + 3, 1 + 1],
            2: [1 + 1, 3 + 3]
        });
    });

    it("gives nothing of a shared peptide to a species without own peptides, next to one that has them", () => {
        expect(amountsOf([[1], [3]], [[1, 2], [5]])).toEqual({ 1: [8], 2: [0] });
    });

    it("divides a shared peptide equally when none of its species has an own amount in the sample", () => {
        expect(amountsOf([[1], [0, 2]], [[1, 2], [6, 6]])).toEqual({ 1: [3, 8], 2: [3, 0] });
    });

    it("gives a pig nothing extra for the trypsin of the laboratory", () => {
        const HUMAN = 9606, PIG = 9823;
        // The amount of trypsin itself stays with the pig
        expect(amountsOf([[HUMAN], [30]], [[PIG], [10]], [[PIG], [500], "LGEHNIDVLEGNEQFINAAK"], [[HUMAN, PIG], [40]]))
            .toEqual({ [HUMAN]: [30 + 30], [PIG]: [10 + 500 + 10] });
        // With an L in the place of an I, as some programs write it
        expect(amountsOf([[HUMAN], [30]], [[PIG], [500], "LLTHPNFNGNTLDNDLMLLK"], [[HUMAN, PIG], [40]]))
            .toEqual({ [HUMAN]: [30 + 40], [PIG]: [500] });
    });

    it("leaves out a peptide without a species", () => {
        expect(amountsOf([[], [5]], [[1], [2]])).toEqual({ 1: [2] });
    });

    it("gives no species when there are no peptides", () => {
        expect(amountsOf()).toEqual({});
    });
});
