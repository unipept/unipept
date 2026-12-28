import * as d3 from "d3";
import type { OtherRank } from "@/logic/processors/taxonomic/RankAmounts";
import type { Study } from "./StudyAnalysis";

/**
 * Adds up the samples that come from the same person or culture, because they count as one sample in a test. The first
 * one of each set gets the amounts of all of them. The others keep their own amounts, and must not be compared.
 *
 * @param sets the places of the samples that belong together
 */
export function combineSamples(study: Study, sets: number[][]): Study {
    const combined = (amounts: Float64Array) => {
        const result = amounts.slice();
        sets.forEach(set => result[set[0]] = d3.sum(set, sample => amounts[sample]));
        return result;
    };
    const combinedRows = <K>(rows: Map<K, Float64Array>) =>
        new Map([...rows].map(([key, amounts]) => [key, combined(amounts)]));
    const combinedRanks = (ranks: Study["otherRanks"]) => Object.fromEntries(
        Object.entries(ranks).map(([rank, rows]) => [rank, combinedRows(rows)])
    ) as Record<OtherRank, Map<number, Float64Array>>;
    return {
        ...study,
        peptides: study.peptides.map(peptide => ({ ...peptide, amounts: combined(peptide.amounts) })),
        species: combinedRows(study.species),
        families: combinedRows(study.families),
        otherRanks: combinedRanks(study.otherRanks),
        otherRanksOfAll: combinedRanks(study.otherRanksOfAll),
        totals: combined(study.totals),
        measured: combined(study.measured),
        microbes: combined(study.microbes)
    };
}
