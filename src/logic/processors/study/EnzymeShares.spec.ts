import { describe, expect, it } from "vitest";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { StudyPeptide } from "./StudyAnalysis";
import { compareStudy } from "./StudyComparison";
import { noOtherRanks } from "../../../../tests/unit/noOtherRanks";

/** Two species of one family, a species of another one, and the host. */
const ALPHA = 11, BETA = 12, GAMMA = 21, HOST = 91, FAMILY = 10, OTHER_FAMILY = 20;

const peptides = (
    count: number, species: NcbiId[], family: NcbiId, first: number, second: number, ...annotations: string[]
): StudyPeptide[] => Array.from({ length: count }, () => ({
    sequence: "PEPTIDE", species, family, annotations, isAnimalOrPlant: false,
    // The last sample does not take part
    amounts: new Float64Array([first, 1.02 * first, 0.98 * first, second, 1.01 * second, 0.99 * second, 1000])
}));

const enzymesOf = (all: StudyPeptide[]) => {
    const totals = all[0].amounts.map((_, i) => all.reduce((sum, { amounts }) => sum + amounts[i], 0));
    return new Map(compareStudy({
        study: {
            peptides: all, nearMisses: new Map(), species: new Map(), families: new Map(), otherRanks: noOtherRanks(), otherRanksOfAll: noOtherRanks(), higherTaxa: new Map(), ownPeptides: new Map(),
            animalsAndPlants: new Set([HOST]), totals, measured: totals, microbes: totals
        },
        first: [0, 1, 2], second: [3, 4, 5]
    }).enzymes.map(enzyme => [enzyme.key, enzyme]));
};
const rounded = (averages: number[]) => averages.map(share => share.toFixed(3));

describe("enzymeShares", () => {
    // In each group, all microbes together are 10 000
    const enzymes = enzymesOf([
        ...peptides(50, [ALPHA], FAMILY, 100, 90),
        ...peptides(5, [ALPHA], FAMILY, 20, 100, "EC:1.1.1.1", "GO:0000001"),
        ...peptides(5, [BETA], FAMILY, 40, 60, "EC:1.1.1.1"),
        ...peptides(5, [], FAMILY, 20, 20, "EC:1.1.1.1"),
        ...peptides(5, [], 0, 20, 20, "EC:1.1.1.1"),
        ...peptides(5, [GAMMA], OTHER_FAMILY, 100, 100, "EC:1.1.1.1", "EC:1.1.1.2"),
        ...peptides(5, [GAMMA], OTHER_FAMILY, 0.4, 0.4, "EC:1.1.1.3"),
        ...peptides(1, [GAMMA], OTHER_FAMILY, 0, 0, "EC:1.1.1.4"),
        ...peptides(1, [HOST], HOST, 500, 500, "EC:1.1.1.1"),
        ...peptides(40, [GAMMA], OTHER_FAMILY, 99.95, 99.95)
    ]);
    const enzyme = enzymes.get("EC:1.1.1.1")!;

    it("gives the share of every enzyme that is seen in all microbes", () => {
        expect([...enzymes.keys()]).toEqual(["EC:1.1.1.1", "EC:1.1.1.2", "EC:1.1.1.3"]);
        expect(rounded(enzyme.averages)).toEqual(["0.100", "0.150"]);
        expect(enzyme.first).toHaveLength(3);
        expect(enzyme.peptides).toBe(25);
    });

    it("tells who makes it, the largest one first", () => {
        expect(enzyme.species.map(({ microbe, averages }) => [microbe, ...rounded(averages)])).toEqual([
            [GAMMA, "0.050", "0.050"], [ALPHA, "0.010", "0.050"], [BETA, "0.020", "0.030"]
        ]);
        // Also what has no species
        expect(enzyme.families.map(({ microbe, averages }) => [microbe, ...rounded(averages)]))
            .toEqual([[FAMILY, "0.040", "0.090"], [OTHER_FAMILY, "0.050", "0.050"]]);
    });

    it("does not name a species that is not in the groups", () => {
        const { species } = enzymesOf([
            ...peptides(1, [ALPHA], FAMILY, 10, 10), ...peptides(1, [BETA], FAMILY, 0, 0),
            ...peptides(1, [ALPHA, BETA], FAMILY, 10, 10, "EC:1.1.1.1")
        ]).get("EC:1.1.1.1")!;
        expect(species.map(({ microbe }) => microbe)).toEqual([ALPHA]);
    });

    it("tells how it changes in a family, as a share of that family", () => {
        expect(enzyme.inFamilies.map(({ family, averages }) => [family, ...rounded(averages)])).toEqual([
            [FAMILY, (400 / 5400).toFixed(3), (900 / 5400).toFixed(3)],
            [OTHER_FAMILY, (500 / 4500).toFixed(3), (500 / 4500).toFixed(3)]
        ].sort(([, , a], [, , b]) => Number(b) - Number(a)));
    });

    it("asks whether it changes more than 1.2 times, and does not test what is rare", () => {
        expect(enzymes.get("EC:1.1.1.3")!.change).toBeUndefined();

        const verdicts = (second: number) => {
            const { change } = enzymesOf([
                ...peptides(10, [ALPHA], FAMILY, 100, second, "EC:1.1.1.1"), ...peptides(90, [ALPHA], FAMILY, 100, 100)
            ]).get("EC:1.1.1.1")!;
            return [change!.pValue < 0.5, change!.isClear];
        };
        expect(verdicts(118)).toEqual([false, false]);
        expect(verdicts(135)).toEqual([true, false]);
        expect(verdicts(200)).toEqual([true, true]);
    });
});
