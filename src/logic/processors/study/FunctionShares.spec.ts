import { describe, expect, it } from "vitest";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { studyFunctions } from "./FunctionShares";
import { microbePeptides } from "./MicrobePeptides";
import type { StudyPeptide } from "./StudyAnalysis";

const FAMILY = 10, OTHER_FAMILY = 20, HOST = 90;

const peptide = (family: NcbiId, amounts: number[], annotations: string[] = [], isAnimalOrPlant = false): StudyPeptide =>
    ({ sequence: "AALTER", species: [], family, annotations, isAnimalOrPlant, amounts: new Float64Array(amounts) });
/** The second sample does not take part. */
const [first, second] = [[0], [2]];

describe("microbePeptides", () => {
    it("leaves out what can come from an animal or a plant", () => {
        const [microbe, unknown] = [peptide(FAMILY, [1]), peptide(0, [2])];
        const peptides = [
            microbe, unknown, peptide(HOST, [3], [], true), peptide(0, [4], [], true), { ...peptide(0, [5]), species: [11, 91] }
        ];

        expect(microbePeptides({ peptides, animalsAndPlants: new Set([HOST, 91]) }, new Map())).toEqual([microbe, unknown]);
    });

    it("adds the pathways that all microbes together have enough enzymes of", () => {
        const peptides = [1, 2, 3].map(i => peptide(i, [1], [`EC:9.9.9.${i}`]));
        const pathways = new Map(["9.9.9.1", "9.9.9.2", "9.9.9.3"].map(enzyme => [enzyme, ["map1"]]));

        expect(microbePeptides({ peptides, animalsAndPlants: new Set() }, pathways)[0].annotations)
            .toEqual(["EC:9.9.9.1", "KEGG:map1"]);
    });
});

describe("studyFunctions", () => {
    const peptides = [
        peptide(FAMILY, [10, 0, 5], ["EC:1.1.1.1", "GO:0001"]),
        peptide(FAMILY, [10, 0, 15], ["GO:0001"]),
        peptide(OTHER_FAMILY, [20, 0, 10], ["EC:1.1.1.1"]),
        peptide(0, [10, 0, 20], ["EC:1.1.1.1", "EC:2.2.2.2"]),
        peptide(OTHER_FAMILY, [0, 100, 0], ["EC:3.3.3.3", "EC:1.1.1.1"])
    ];
    const none = { EC: [], GO: [], IPR: [], KEGG: [] };
    const change = { family: OTHER_FAMILY, annotation: "EC:1.1.1.1", isClear: false } as AnnotationChange;

    it("gives the share that every function has of all microbes, the largest one first", () => {
        const { perKind } = studyFunctions({ peptides, first, second, changes: none });

        expect(perKind.EC.map(({ annotation, averages, peptides }) => [annotation, averages, peptides.length])).toEqual([
            ["EC:1.1.1.1", [0.8, 0.7], 3], ["EC:2.2.2.2", [0.2, 0.4], 1]
        ]);
        expect(perKind.GO.map(({ annotation, averages }) => [annotation, averages])).toEqual([["GO:0001", [0.4, 0.4]]]);
        expect([perKind.IPR, perKind.KEGG]).toEqual([[], []]);
    });

    it("gives the share in every known family, with the change where it was tested", () => {
        const { perKind: { EC }, familiesOf } = studyFunctions({
            peptides, first, second, changes: { ...none, EC: [change] }
        });

        expect(EC.map(({ changes }) => changes)).toEqual([[change], []]);
        expect(familiesOf(EC[0])).toEqual([
            { family: OTHER_FAMILY, averages: [1, 1], change },
            { family: FAMILY, averages: [0.5, 0.25], change: undefined }
        ]);
        expect(familiesOf(EC[1])).toEqual([]);
    });

    it("leaves a sample without the family out of its averages", () => {
        // The second sample has nothing of the first family
        const { perKind: { GO }, familiesOf } = studyFunctions({ peptides, first: [0, 1], second, changes: none });

        expect(familiesOf(GO[0])[0].averages).toEqual([1, 1]);
        expect(GO[0].averages).toEqual([0.2, 0.4]);
    });

    it("finds nothing without peptides", () => {
        expect(studyFunctions({ peptides: [], first, second, changes: none }).perKind).toEqual({ EC: [], GO: [], IPR: [], KEGG: [] });
    });
});
