import { describe, expect, it } from "vitest";
import { welchTest } from "@/logic/processors/comparison/Statistics";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { divisionOverSpecies } from "@/logic/processors/taxonomic/SpeciesAmounts";
import { pathwayReasons } from "./PathwayReasons";
import type { PathwayReason } from "./PathwayReasons";
import type { StudyPeptide } from "./StudyAnalysis";
import { noOtherRanks } from "../../../../tests/unit/noOtherRanks";

const FIRST = [0, 1, 2], SECOND = [3, 4, 5];
/** Two species with the family that each belongs to, and the host. */
const ALPHA = 11, BETA = 21, HOST = 91, FAMILY_OF: Record<NcbiId, NcbiId> = { [ALPHA]: 10, [BETA]: 20, [HOST]: 90 };

const ENZYMES = ["EC:9.9.9.1", "EC:9.9.9.2", "EC:9.9.9.3"];
const pathways = new Map(ENZYMES.map(enzyme => [enzyme.slice(3), ["map1"]]));

/** Amounts that differ a bit between the samples of a group, around an average for each group. */
const amounts = (first: number, second: number) => [first, 1.02 * first, 0.98 * first, second, 1.01 * second, 0.99 * second];
let count = 0;
const peptide = (species: NcbiId[], values: number[], annotations: string[] = [], family = FAMILY_OF[species[0]] ?? 0): StudyPeptide =>
    ({
        sequence: `PEPTIDE${count++}`, species, family, annotations, isAnimalOrPlant: false,
        amounts: new Float64Array(values)
    });
/** The peptides of a species without a pathway, enough for a test within its family. */
const rest = (species: NcbiId[], first: number, second: number, family?: NcbiId) =>
    Array.from({ length: 60 }, () => peptide(species, amounts(first / 60, second / 60), [], family));
/** The peptides with the pathway: two for each enzyme. */
const makers = (species: NcbiId[], first: number, second: number, family?: NcbiId) =>
    [...ENZYMES, ...ENZYMES].map(enzyme => peptide(species, amounts(first / 6, second / 6), [enzyme], family));

const reasonsOf = (peptides: StudyPeptide[], enzymes = pathways, leftOut = new Set<NcbiId>()) => pathwayReasons({
    study: {
        peptides, nearMisses: new Map(), species: new Map(), families: new Map(), otherRanks: noOtherRanks(),
        otherRanksOfAll: noOtherRanks(), ownPeptides: new Map(), animalsAndPlants: new Set([HOST, FAMILY_OF[HOST]]),
        totals: new Float64Array(6), measured: new Float64Array(6), microbes: new Float64Array(6)
    },
    pathways: enzymes, first: FIRST, second: SECOND, amountsPerSpecies: divisionOverSpecies(peptides), leftOut
});
const only = (peptides: StudyPeptide[]) => {
    const { reasons } = reasonsOf(peptides);
    expect(reasons).toHaveLength(1);
    return reasons[0];
};
const partsOf = ({ contributions }: PathwayReason, wanted: NcbiId) =>
    contributions.find(({ species, family }) => (species ?? family) === wanted)!;
/** What the contributions leave of the change. */
const missing = ({ averages, contributions, unknown }: PathwayReason) =>
    averages[1] - averages[0] - unknown - contributions.reduce((sum, { number, making }) => sum + number + making, 0);

describe("pathwayReasons", () => {
    it("finds that there are more of the microbes", () => {
        // Alpha becomes four times as much, with its pathway. A half of all is 1000
        const result = only([
            ...rest([ALPHA], 90, 360), ...makers([ALPHA], 10, 40), ...rest([BETA], 900, 600)
        ]);

        expect(result).toMatchObject({ key: "KEGG:map1", reason: "number", isClear: true, unknown: 0 });
        expect(result.averages.map(share => share.toFixed(3))).toEqual(["0.010", "0.040"]);
        expect(partsOf(result, ALPHA)).toMatchObject({ species: ALPHA, family: 10 });
        expect(partsOf(result, ALPHA).number).toBeCloseTo(0.03);
        expect(partsOf(result, ALPHA).making).toBeCloseTo(0);
        expect(missing(result)).toBeCloseTo(0, 12);
    });

    it("finds that the same microbes make more of it", () => {
        const result = only([
            ...rest([ALPHA], 480, 420), ...makers([ALPHA], 20, 80), ...rest([BETA], 500, 500)
        ]);

        expect(result.reason).toBe("making");
        expect(partsOf(result, ALPHA).making).toBeCloseTo(0.06);
        expect(partsOf(result, ALPHA).number).toBeCloseTo(0);
        expect(result.reasonPValue).toBeLessThan(0.01);
        expect(missing(result)).toBeCloseTo(0, 12);
    });

    it("measures each part with the average of the other one", () => {
        // From 20% to 40% of all microbes, and from 10% to 20% of its own protein, which its peptides confirm
        const result = only([
            ...rest([ALPHA], 180, 320), ...makers([ALPHA], 20, 80), ...rest([BETA], 800, 600)
        ]);

        expect(partsOf(result, ALPHA).number).toBeCloseTo(0.2 * 0.15, 3);
        expect(partsOf(result, ALPHA).making).toBeCloseTo(0.1 * 0.3, 3);
        expect(missing(result)).toBeCloseTo(0, 12);
    });

    it("gives both reasons when one is clearly larger, but not by far", () => {
        // 0.048 because of the number and 0.028 because of what each makes
        const result = only([
            ...rest([ALPHA], 176, 400), ...makers([ALPHA], 24, 100), ...rest([BETA], 800, 500)
        ]);

        expect(result.reason).toBe("both");
        expect(result.correctedReasonPValue).toBeLessThan(0.05);
    });

    it("does not give both reasons when one of them is very small", () => {
        // 0.0084 because of the number, 0.0024 because of what each makes, and 0.004 of unknown microbes
        const result = only([
            ...rest([ALPHA], 180, 249.2), ...makers([ALPHA], 20, 30.8), ...makers([], 1, 5, 0), ...rest([BETA], 799, 715)
        ]);

        expect(result.correctedReasonPValue).toBeLessThan(0.05);
        expect(result.reason).toBeUndefined();
    });

    it("does not count peptides that are in none of the compared samples", () => {
        const peptides = [...rest([ALPHA], 480, 420), ...makers([ALPHA], 20, 80), ...rest([BETA], 500, 500)];
        // Another pathway of the same peptides, and many peptides of its own in a sample that is left out
        const both = new Map(ENZYMES.map(enzyme => [enzyme.slice(3), ["map1", "map2"]]));
        both.set("8.8.8.8", ["map2"]);
        const unseen = Array.from({ length: 40 }, () => peptide([BETA], Array(6).fill(0), ["EC:8.8.8.8"]));

        expect(reasonsOf([...peptides, ...unseen], both).reasons.map(({ samePeptides }) => samePeptides)).toEqual([["KEGG:map2"]]);
    });

    it("gives no reason when the samples do not show which one is larger", () => {
        const result = only([
            ...Array.from({ length: 60 }, () => peptide([ALPHA], [2, 3, 4, 4, 5.5, 7])), ...makers([ALPHA], 20, 80),
            ...Array.from({ length: 60 }, () => peptide([BETA], [15, 14, 13, 12, 10.5, 9]))
        ]);

        expect(result.reason).toBeUndefined();
        expect(result.correctedReasonPValue).toBeGreaterThan(0.05);
        expect(missing(result)).toBeCloseTo(0, 12);
    });

    it("tests the reasons with the differences between the samples", () => {
        // There is as much of the microbe in every sample, so only what it makes differs
        const pathway = [20, 30, 25, 80, 100, 70];

        const result = only([
            ...ENZYMES.map(enzyme => peptide([ALPHA], pathway.map(amount => amount / 3), [enzyme])),
            peptide([ALPHA], pathway.map(amount => 500 - amount)), peptide([BETA], amounts(500, 500).map(() => 500))
        ]);

        expect(result.reasonPValue).toBeCloseTo(welchTest([20, 30, 25], [80, 100, 70]).pValue, 10);
    });

    describe("when a microbe changes a lot", () => {
        /** Three peptides with the pathway, which are too few for a test within the family. */
        const few = (first: number, second: number) =>
            ENZYMES.map(enzyme => peptide([ALPHA], amounts(first / 3, second / 3), [enzyme]));
        const growing = (own: StudyPeptide[]) => only([
            ...rest([ALPHA], 90, 330), ...own, ...rest([BETA], 900, 600)
        ]);

        it("does not trust that each makes more when its own peptides do not confirm it", () => {
            // The peptides of the other family do, but they say nothing about this one
            const result = growing([...few(10, 70), ...makers([BETA], 10, 40)]);

            expect(partsOf(result, ALPHA).making).toBe(0);
            expect(partsOf(result, BETA).making).toBeGreaterThan(0);
            expect(missing(result)).toBeCloseTo(0, 12);
        });

        it("does not trust it when only a relative makes more", () => {
            const GAMMA = 12;
            FAMILY_OF[GAMMA] = FAMILY_OF[ALPHA];
            const result = growing([...few(10, 60), ...rest([GAMMA], 180, 120), ...makers([GAMMA], 20, 80)]);

            expect(partsOf(result, ALPHA).making).toBe(0);
            expect(partsOf(result, GAMMA).making).toBeGreaterThan(0);
        });

        it("trusts it when the microbe itself changes little", () => {
            const result = only([...rest([ALPHA], 300, 330), ...few(10, 70), ...rest([BETA], 690, 600)]);

            expect(partsOf(result, ALPHA).making).toBeGreaterThan(0.01);
        });

        it("does when they confirm it", () => {
            expect(partsOf(growing(makers([ALPHA], 10, 70)), ALPHA).making).toBeGreaterThan(0.01);
        });

        it("does not when it or its family changes too much to compare", () => {
            const peptides = [...rest([ALPHA], 90, 360), ...makers([ALPHA], 10, 70), ...rest([BETA], 900, 570)];
            const makingOf = (...leftOut: NcbiId[]) =>
                partsOf(reasonsOf(peptides, pathways, new Set(leftOut)).reasons[0], ALPHA).making;
            expect(makingOf()).toBeGreaterThan(0.01);
            expect(makingOf(FAMILY_OF[ALPHA])).toBe(0);
            expect(makingOf(ALPHA)).toBe(0);
        });

        it("does when each makes less while there are more of them", () => {
            const result = only([
                ...rest([ALPHA], 100, 390), ...few(60, 30), ...rest([BETA], 840, 580)
            ]);

            expect(partsOf(result, ALPHA).number).toBeGreaterThan(0);
            expect(partsOf(result, ALPHA).making).toBeLessThan(0);
        });
    });

    it("does not tell what a microbe makes with almost nothing of it in a group", () => {
        const resultWith = (amount: number) => only([
            ...rest([ALPHA], amount - 5, amount - 20), ...makers([ALPHA], 5, 20), ...rest([BETA], 1000 - amount, 1000 - amount)
        ]);

        // The amount in one sample, and each group has three
        expect(partsOf(resultWith(35), ALPHA).making).toBeCloseTo(0.015);
        // There is as much of it in both groups, so the number is not the reason either
        const rare = resultWith(32);
        expect(rare.contributions).toEqual([]);
        expect(rare.unknown).toBeCloseTo(0.015);
        expect(rare.reason).toBeUndefined();
        expect(missing(rare)).toBeCloseTo(0, 12);
    });

    it("gives the number as the reason when a rare microbe itself changes a lot in the same direction", () => {
        const resultWith = (first: number, second: number) => only([
            ...rest([ALPHA], first, second), ...makers([ALPHA], 5, 20), ...rest([BETA], 995 - first, 980 - second)
        ]);

        expect(partsOf(resultWith(5, 300), ALPHA)).toMatchObject({ making: 0, number: expect.closeTo(0.015, 5) });
        // It becomes rare, and still there is more of the pathway
        expect(resultWith(300, 5).contributions).toEqual([]);
    });

    it("counts a family apart when the species is not known, and what nobody knows on its own", () => {
        const result = only([
            ...rest([], 480, 420, 10), ...makers([], 20, 60, 10), ...makers([], 10, 30, 0),
            ...rest([], 100, 100, 0), ...rest([ALPHA], 100, 100), ...rest([BETA], 290, 290)
        ]);

        expect(result.contributions).toHaveLength(1);
        expect(partsOf(result, 10).species).toBeUndefined();
        expect(result.unknown).toBeCloseTo(0.02);
        expect(missing(result)).toBeCloseTo(0, 12);
    });

    it("gives no reason when most of the change comes from unknown microbes", () => {
        const result = only([
            ...rest([ALPHA], 480, 480), ...makers([ALPHA], 10, 20), ...makers([], 10, 80, 0), ...rest([BETA], 500, 420)
        ]);

        expect(result.correctedReasonPValue).toBeLessThan(0.05);
        expect(result.reason).toBeUndefined();
    });

    it("divides a shared peptide over its species", () => {
        const result = only([
            ...rest([ALPHA], 300, 300), ...rest([BETA], 600, 600), ...makers([ALPHA, BETA], 10, 40, 0)
        ]);

        expect(result.contributions.map(({ species, family }) => [species, family])).toEqual([[ALPHA, 10], [BETA, 20]]);
        const [alpha, beta] = result.contributions.map(({ number, making }) => number + making);
        expect(beta / alpha).toBeCloseTo(2);
    });

    it("leaves out what can come from an animal or a plant", () => {
        const microbes = [...rest([ALPHA], 480, 420), ...makers([ALPHA], 20, 80), ...rest([BETA], 500, 500)];
        const host = [...rest([HOST], 100, 4000), ...makers([HOST], 10, 900), ...makers([ALPHA, HOST], 10, 900, 0)];
        // Only its taxa show where it comes from
        const unknown = makers([], 10, 900, 0).map(peptide => ({ ...peptide, isAnimalOrPlant: true }));

        expect(only([...microbes, ...host, ...unknown]).averages).toEqual(only(microbes).averages);
    });

    it("needs three enzymes of a pathway, of all microbes together", () => {
        const of = (species: NcbiId, ...enzymes: string[]) =>
            enzymes.map(enzyme => peptide([species], amounts(10, 40), [enzyme]));
        const others = [...rest([ALPHA], 480, 420), ...rest([BETA], 500, 500)];

        expect(reasonsOf([...others, ...of(ALPHA, ENZYMES[0], ENZYMES[1])]).tested).toBe(0);
        expect(reasonsOf([...others, ...of(ALPHA, ENZYMES[0], ENZYMES[1]), ...of(BETA, ENZYMES[2])]).tested).toBe(1);
    });

    describe("with several pathways", () => {
        const everything = [...rest([ALPHA], 480, 420), ...makers([ALPHA], 20, 80), ...rest([BETA], 500, 500)];
        /** Two other pathways, on enzymes of their own. */
        const inPathway = (id: string, first: number, second: number) => {
            const enzymes = [1, 2, 3].map(i => `EC:8.8.${id}.${i}`);
            return {
                entries: enzymes.map((enzyme): [string, string[]] => [enzyme.slice(3), [`map${id}`]]),
                peptides: enzymes.map(enzyme =>
                    peptide([BETA], [first, 1.1 * first, 0.9 * first, second, 1.1 * second, 0.9 * second], [enzyme]))
            };
        };

        it("gives the pathways of the same peptides once", () => {
            const both = new Map(ENZYMES.map(enzyme => [enzyme.slice(3), ["map1", "map2"]]));

            const { tested, reasons } = reasonsOf(everything, both);

            expect(tested).toBe(2);
            expect(reasons.map(({ key, samePeptides }) => [key, samePeptides])).toEqual([["KEGG:map1", ["KEGG:map2"]]]);
        });

        it("gives only the clear changes, the most certain one first, and corrects for their number", () => {
            const small = inPathway("7", 10, 11), up = inPathway("8", 5, 30);

            const { tested, reasons } = reasonsOf(
                [...rest([ALPHA], 420, 480), ...makers([ALPHA], 80, 20), ...rest([BETA], 500, 500), ...small.peptides, ...up.peptides],
                new Map([...pathways, ...small.entries, ...up.entries])
            );

            expect(tested).toBe(3);
            expect(reasons.map(({ key }) => key)).toEqual(["KEGG:map1", "KEGG:map8"]);
            const largest = Math.max(...reasons.map(({ reasonPValue }) => reasonPValue));
            const smallest = reasons.find(({ reasonPValue }) => reasonPValue < largest)!;
            expect(smallest.correctedReasonPValue).toBeCloseTo(Math.min(2 * smallest.reasonPValue, largest), 12);
        });
    });

    it("gives nothing when a sample has no microbes", () => {
        const peptides = [...rest([ALPHA], 480, 420), ...makers([ALPHA], 20, 80)];
        peptides.forEach(({ amounts }) => amounts[4] = 0);

        expect(reasonsOf([...peptides, ...rest([HOST], 100, 100)])).toEqual({ tested: 0, reasons: [] });
    });
});
