import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange, AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { withPathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { addUp } from "./SampleRows";
import type { Study, StudyPeptide } from "./StudyAnalysis";
import type { StudyComparison } from "./StudyComparison";
import { sampleShares, sharesOfFamily } from "./StudyParts";
import type { SampleShares } from "./StudyParts";

/** What the user can ask about a family: about one of its enzymes, one of its pathways, or the family itself. */
export type QuestionKind = "EC" | "KEGG" | "family";

export interface StudyQuestion {
    kind: QuestionKind;
    family: NcbiId;
    /** The enzyme or the pathway. */
    annotation?: string;
}

export const isSameQuestion = (a: StudyQuestion, b: StudyQuestion): boolean =>
    a.family === b.family && a.kind === b.kind && a.annotation === b.annotation;

/** The changes that a kind of question is about, in all families. */
export const changesOfKind = (
    { annotations, families }: StudyComparison, kind: QuestionKind
): (AnnotationChange | AmountChange<NcbiId>)[] => kind === "family" ? families : annotations[kind];

/** The result of the test for a question. Not there when there is too little to test. */
export const changeOf = (
    { annotations, families }: StudyComparison, { kind, family, annotation }: StudyQuestion
): AnnotationChange | AmountChange<NcbiId> | undefined => kind === "family"
    ? families.find(({ key }) => key === family)
    : annotations[kind].find(change => change.family === family && change.annotation === annotation);

/** The p-value that a yes needs. With more questions it is lower, because each one can be right by chance. */
export const questionLimit = (questions: number): number => ERROR_RATE / questions;

/** The p-value that a change needs when it is one of a whole list, given those of the list. */
export function listLimit(changes: { pValue: number, correctedPValue: number }[]): number {
    const passed = changes.filter(({ correctedPValue }) => correctedPValue <= ERROR_RATE).length;
    return ERROR_RATE * Math.max(1, passed) / changes.length;
}

interface QuestionSharesInput {
    study: Study;
    /** The places of the samples of the first group in the amounts. */
    first: number[];
    second: number[];
    pathways: EnzymePathways;
}

/**
 * The share that the question is about, with the number of peptides that it comes from: that of the enzyme or pathway in
 * the family, or that of the family in all microbes.
 */
export function questionShares(
    { kind, family, annotation }: StudyQuestion, { study, first, second, pathways }: QuestionSharesInput
): SampleShares & { peptides: number } {
    const isSeen = ({ amounts }: StudyPeptide) => [...first, ...second].some(sample => amounts[sample] > 0);
    const members = study.peptides.filter(peptide => peptide.family === family);
    if (kind === "family") {
        const shares = sampleShares(study.families.get(family)!, study.microbes, first, second);
        return { ...shares, peptides: members.filter(isSeen).length };
    }
    // The enzymes of all samples decide which pathways a family has
    const own = (kind === "KEGG" ? withPathways(members, pathways) : members)
        .filter(peptide => peptide.annotations.includes(annotation!) && isSeen(peptide));
    const amountsOf = (peptides: StudyPeptide[]) =>
        addUp(study.totals.length, peptides.map(({ amounts }) => amounts));
    return { ...sharesOfFamily(amountsOf(own), amountsOf(members), first, second), peptides: own.length };
}

/**
 * Whether the answer is yes. The averages must confirm it, as for a clear change on the other pages. But the change can be
 * smaller, because the user only asks whether there is one, and sees its size next to the answer.
 */
export const isProven = (
    { pValue, isConfirmed }: { pValue: number, isConfirmed: boolean }, questions: number
): boolean => pValue <= questionLimit(questions) && isConfirmed;

/** The families that something can be asked about. */
export const familiesToAsk = ({ annotations, families }: StudyComparison): NcbiId[] => [
    ...new Set([...families.map(({ key }) => key), ...[...annotations.EC, ...annotations.KEGG].map(({ family }) => family)])
];

/** The enzymes or pathways of a family that something can be asked about. */
export const annotationsToAsk = ({ annotations }: StudyComparison, kind: "EC" | "KEGG", family: NcbiId): string[] =>
    d3.sort(annotations[kind].filter(change => change.family === family).map(({ annotation }) => annotation));
