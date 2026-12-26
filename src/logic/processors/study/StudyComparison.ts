import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import GroupComparison from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange, AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import type { Study } from "./StudyAnalysis";

export interface StudyComparisonInput {
    study: Pick<Study, "peptides" | "species" | "families">;
    /** The places of the samples of both groups in the study. */
    first: number[];
    second: number[];
}

export interface StudyComparison {
    species: AmountChange<NcbiId>[];
    families: AmountChange<NcbiId>[];
    /** How much the annotations change, compared with the family that has them. */
    annotations: Record<"EC" | "GO" | "IPR", AnnotationChange[]>;
}

export function compareStudy({ study, first, second }: StudyComparisonInput): StudyComparison {
    const totals = new Float64Array(study.peptides[0]?.amounts.length ?? 0);
    for (const { amounts } of study.peptides) {
        amounts.forEach((amount, sample) => totals[sample] += amount);
    }
    const comparison = new GroupComparison(totals, first, second);

    const placed = study.peptides.filter(peptide => peptide.family !== 0);
    const beyondFamily = (prefix: string) => comparison.beyondFamily(placed.map(peptide => ({
        ...peptide,
        annotations: peptide.annotations.filter(annotation => annotation.startsWith(prefix))
    })));
    return {
        species: comparison.changes(study.species),
        families: comparison.changes(study.families),
        annotations: { EC: beyondFamily("EC:"), GO: beyondFamily("GO:"), IPR: beyondFamily("IPR:") }
    };
}
