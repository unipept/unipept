import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import GroupComparison from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange, AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { AmountRank, OtherRank } from "@/logic/processors/taxonomic/RankAmounts";
import type { Study } from "./StudyAnalysis";
import { mapRanks, organismRows } from "./StudyParts";

export interface StudyComparisonInput {
    study: Study;
    /** The places of the samples of both groups in the study. */
    first: number[];
    second: number[];
}

export interface StudyComparison {
    /** The changes of the microbes, as a share of all microbes. Empty when a sample has no microbes. */
    species: AmountChange<NcbiId>[];
    families: AmountChange<NcbiId>[];
    /** How much a family changes next to the family in the middle, or next to the other one of two families. */
    familiesNextToMiddle: AmountChange<NcbiId>[];
    /** The same for the other ranks. Every rank is a list of tests of its own. */
    otherRanks: Record<OtherRank, { changes: AmountChange<NcbiId>[], nextToMiddle: AmountChange<NcbiId>[] }>;
    /** The changes of the microbes, animals and plants, as a share of the whole sample. */
    organisms: Record<AmountRank, AmountChange<NcbiId>[]>;
    /** How much the annotations of the peptides change, compared with the family that has them. */
    annotations: Record<"EC" | "GO" | "IPR", AnnotationChange[]>;
}

export function compareStudy({ study, first, second }: StudyComparisonInput): StudyComparison {
    const ofMicrobes = [...first, ...second].every(sample => study.microbes[sample] > 0)
        ? new GroupComparison(study.microbes, first, second)
        : undefined;
    const microbes = (rows: Map<NcbiId, Float64Array>) => [...rows].filter(([id]) => !study.animalsAndPlants.has(id));
    const species = microbes(study.species);
    const families = microbes(study.families);

    const comparison = new GroupComparison(study.totals, first, second);

    const placed = study.peptides.filter(peptide => peptide.family !== 0);
    const beyondFamily = (prefix: string) => comparison.beyondFamily(placed.map(peptide => ({
        ...peptide,
        annotations: peptide.annotations.filter(annotation => annotation.startsWith(prefix))
    })));
    return {
        species: ofMicrobes?.changes(species) ?? [],
        families: ofMicrobes?.changes(families) ?? [],
        familiesNextToMiddle: ofMicrobes?.changesNextToMiddle(families) ?? [],
        otherRanks: Object.fromEntries(OTHER_RANKS.map(rank => [rank, {
            changes: ofMicrobes?.changes(study.otherRanks[rank]) ?? [],
            nextToMiddle: ofMicrobes?.changesNextToMiddle(study.otherRanks[rank]) ?? []
        }])) as StudyComparison["otherRanks"],
        organisms: mapRanks(organismRows(study), rows => comparison.changes(rows)),
        annotations: { EC: beyondFamily("EC:"), GO: beyondFamily("GO:"), IPR: beyondFamily("IPR:") }
    };
}
