import { describe, expect, it } from "vitest";
import type { AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { divisionOverSpecies } from "@/logic/processors/taxonomic/SpeciesAmounts";
import { proteinChanges } from "./ProteinChanges";
import type { StudyPeptide } from "./StudyAnalysis";

const PRAUSNITZII = 853, DUNCANIAE = 411483;

/** A peptide of Oscillospiraceae, with an amount in one sample of each group. */
const peptide = (amounts: number[], annotations: string[], species: number[] = [PRAUSNITZII]): StudyPeptide =>
    ({ sequence: "AALTER", species, family: 216572, annotations, isAnimalOrPlant: false, amounts: new Float64Array(amounts) });
const change = (annotation: string, size: number, rest: Partial<AnnotationChange> = {}): AnnotationChange => ({
    family: 216572, annotation, change: size, familyChange: 0, peptides: 3, pValue: 0.01, correctedPValue: 0.02,
    isConfirmed: true, isClear: true, ...rest
});
const changesOf = (peptides: StudyPeptide[], changes: Partial<Record<"EC" | "GO" | "IPR" | "KEGG", AnnotationChange[]>>) =>
    proteinChanges({
        peptides, changes: { EC: [], GO: [], IPR: [], KEGG: [], ...changes }, first: [0], second: [1],
        amountsPerSpecies: divisionOverSpecies(peptides), pathways: new Map([["9.9.9.1", ["map1"]]])
    });

describe("proteinChanges", () => {
    it("puts the names of the same proteins together, and counts their peptides once", () => {
        const peptides = [
            peptide([1, 6], ["EC:9.9.9.1", "GO:0000001"]), peptide([1, 6], ["EC:9.9.9.1", "GO:0000001"]),
            peptide([1, 6], ["GO:0000001"]), peptide([1, 6], ["IPR:IPR000001"]), peptide([6, 1], [])
        ];

        const result = changesOf(peptides, {
            EC: [change("EC:9.9.9.1", 2)], GO: [change("GO:0000001", 2, { pValue: 0.001 })],
            IPR: [change("IPR:IPR000001", 2), change("IPR:IPR000009", 2, { isClear: false })]
        });

        expect(result.map(({ peptides, functions }) => [peptides, ...functions.map(({ annotation }) => annotation)]))
            .toEqual([[3, "GO:0000001", "EC:9.9.9.1"], [1, "IPR:IPR000001"]]);
        expect(result[0].functions[1]).toMatchObject({ kind: "EC", allPeptides: 2, first: [0.2], second: [0.48], averages: [0.2, 0.48] });
    });

    it("keeps opposite directions and other families apart", () => {
        const both = ["EC:9.9.9.1", "GO:0000001"];
        const other = { ...peptide([1, 6], both), family: 815 };

        const result = changesOf([peptide([1, 6], both), other], {
            EC: [change("EC:9.9.9.1", 2), change("EC:9.9.9.1", 2, { family: 815 })], GO: [change("GO:0000001", -2)]
        });

        expect(result.map(({ family, isMore }) => [family, isMore])).toEqual([[216572, true], [216572, false], [815, true]]);
    });

    it("does not count a peptide that is in none of the compared samples", () => {
        const peptides = [peptide([1, 6, 0], ["EC:9.9.9.1"]), peptide([0, 0, 5], ["EC:9.9.9.1"])];

        expect(changesOf(peptides, { EC: [change("EC:9.9.9.1", 2)] })[0]).toMatchObject({ peptides: 1 });
    });

    it("leaves a sample without the family out of the averages", () => {
        const peptides = [peptide([1, 0, 6], ["EC:9.9.9.1"]), peptide([1, 0, 6], [])];

        const [{ functions: [enzyme] }] = proteinChanges({
            peptides, changes: { EC: [change("EC:9.9.9.1", 2)], GO: [], IPR: [], KEGG: [] }, first: [0, 1], second: [2],
            amountsPerSpecies: divisionOverSpecies(peptides), pathways: new Map()
        });

        expect(enzyme).toMatchObject({ first: [0.5], second: [0.5], averages: [0.5, 0.5] });
    });

    it("gives the main enzyme of a pathway", () => {
        const peptides = [peptide([1, 6], ["EC:9.9.9.1", "KEGG:map1"])];

        const [{ functions }] = changesOf(peptides, { EC: [change("EC:9.9.9.1", 2)], KEGG: [change("KEGG:map1", 2)] });

        expect(functions.map(({ mainEnzyme }) => mainEnzyme)).toEqual([undefined, "EC:9.9.9.1"]);
    });

    it.each([
        { who: "one species in both groups", rows: [[4, 6, PRAUSNITZII], [1, 2, DUNCANIAE]], first: PRAUSNITZII, second: PRAUSNITZII },
        { who: "another species in each group", rows: [[4, 2, PRAUSNITZII], [1, 9, DUNCANIAE]], first: PRAUSNITZII, second: DUNCANIAE },
        { who: "no main species in one group", rows: [[4, 1, PRAUSNITZII], [1, 1, DUNCANIAE], [0, 1, 40518]], first: PRAUSNITZII },
        // The first group has less than a tenth of the second one
        { who: "the species of the group that has it", rows: [[0, 40, PRAUSNITZII], [1, 2, DUNCANIAE]], first: PRAUSNITZII, second: PRAUSNITZII },
        { who: "a main species, also when others are not known", rows: [[5, 5, undefined], [5, 5, PRAUSNITZII]], first: PRAUSNITZII, second: PRAUSNITZII },
        { who: "several species", rows: [[1, 1, PRAUSNITZII], [1, 1, DUNCANIAE], [1, 1, undefined]] },
        { who: "not known", rows: [[1, 1, PRAUSNITZII], [4, 4, undefined]], isUnknown: true },
        { who: "several, when it is not known in one group only", rows: [[1, 1, PRAUSNITZII], [4, 1, undefined], [0, 1, DUNCANIAE]] }
    ])("tells who makes it: $who", ({ rows, first, second, isUnknown = false }) => {
        const others = peptide([100, 100], []);
        const peptides = [others, ...rows.map(([a, b, species]) =>
            peptide([a!, b!], ["EC:9.9.9.1"], species === undefined ? [] : [species]))];

        const [{ functions: [{ makers }] }] = changesOf(peptides, { EC: [change("EC:9.9.9.1", 2)] });

        expect(makers).toEqual({ first, second, isUnknown });
    });
});
