import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import GroupComparison from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange, AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { ANNOTATION_KINDS } from "./ProteinChanges";
import type { AnnotationKind } from "./ProteinChanges";
import { addUp } from "./SampleRows";
import type { StudyComparison } from "./StudyComparison";
import type { StudyPeptide } from "./StudyAnalysis";
import { sampleShares, sharesOfFamily } from "./StudyParts";
import type { SampleShares } from "./StudyParts";

/**
 * The test is whether a function changes more than this. For all microbes together, the question whether it changes at all
 * would mark too many real but very small changes.
 */
export const TESTED_TIMES = 1.2;

/** The share that a function has of the protein of all microbes. */
export interface FunctionShare extends SampleShares {
    /** Such as "EC:2.4.1.1". */
    annotation: string;
    /** Those with this function. */
    peptides: StudyPeptide[];
    /** Whether it changes in all microbes together. Not there when there is too little to test. */
    change?: Omit<AmountChange<unknown>, "key">;
    /** The changes within a family, for every family in which the function could be tested. */
    changes: AnnotationChange[];
}

/** The share that a function has of the protein of one family. */
export interface FunctionInFamily {
    family: NcbiId;
    /** The average of each group. */
    averages: [number, number];
    /** Not there when there was too little to test. */
    change?: AnnotationChange;
}

/** Every function that is seen in the compared samples, whether it changes or not. */
export interface StudyFunctions {
    /** The largest one first. */
    perKind: Record<AnnotationKind, FunctionShare[]>;
    /** The families that have a function, the one with the largest part of its own protein first. */
    familiesOf: (share: FunctionShare) => FunctionInFamily[];
}

interface StudyFunctionsInput {
    /** Those of all microbes, with their pathways. */
    peptides: StudyPeptide[];
    changes: StudyComparison["annotations"];
    /** The places of the samples of the first group in the amounts. */
    first: number[];
    second: number[];
}

export function studyFunctions({ peptides, changes, first, second }: StudyFunctionsInput): StudyFunctions {
    const compared = [...first, ...second];
    const seen = peptides.filter(({ amounts }) => compared.some(sample => amounts[sample] > 0));
    const samples = peptides[0]?.amounts.length ?? 0;
    const amountsOf = (own: StudyPeptide[]) => addUp(samples, own.map(({ amounts }) => amounts));
    const totals = amountsOf(seen);

    const holders = new Map<string, StudyPeptide[]>();
    for (const peptide of seen) {
        for (const annotation of peptide.annotations) {
            const own = holders.get(annotation) ?? [];
            holders.set(annotation, own);
            own.push(peptide);
        }
    }
    const comparison = compared.every(sample => totals[sample] > 0) ? new GroupComparison(totals, first, second) : undefined;
    const perKind = Object.fromEntries(ANNOTATION_KINDS.map(kind => {
        const ofKind = [...holders].filter(([annotation]) => annotation.startsWith(`${kind}:`))
            .map(([annotation, own]) => ({ annotation, own, amounts: amountsOf(own) }));
        // A pathway is tested for any change, as on the pages about pathways
        const margin = kind === "KEGG" ? 0 : Math.log2(TESTED_TIMES);
        const changeOf = new Map(comparison?.changes(ofKind.map(({ annotation, amounts }) => [annotation, amounts]), margin)
            .map(({ key, ...change }) => [key, change]));
        const tested = d3.group(changes[kind], ({ annotation }) => annotation);
        const shares = ofKind.map(({ annotation, own, amounts }): FunctionShare => ({
            annotation, peptides: own, change: changeOf.get(annotation), changes: tested.get(annotation) ?? [],
            ...sampleShares(amounts, totals, first, second)
        }));
        return [kind, d3.sort(shares, ({ averages }) => -d3.sum(averages))];
    })) as StudyFunctions["perKind"];

    const totalsPerFamily = d3.rollup(seen, amountsOf, ({ family }) => family);
    return {
        perKind,
        familiesOf: ({ peptides: own, changes: tested }) => {
            const families = d3.rollups(own.filter(({ family }) => family !== 0), amountsOf, ({ family }) => family)
                .map(([family, amounts]): FunctionInFamily => ({
                    family,
                    averages: sharesOfFamily(amounts, totalsPerFamily.get(family)!, first, second).averages,
                    change: tested.find(change => change.family === family)
                }));
            return d3.sort(families, ({ averages }) => -d3.sum(averages));
        }
    };
}
