import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import type { PeptidePlacement } from "./RecognisedTaxa";

/**
 * How much there is of every family in every sample: the amounts of its species, and those of the peptides without a
 * recognised species that are placed at the family.
 *
 * @param speciesAmounts for every species its amount in each sample
 * @param peptides the place of every peptide with its amount in each sample
 */
export function familyAmounts(
    ranks: TaxonRanks,
    speciesAmounts: Map<NcbiId, Float64Array>,
    peptides: (PeptidePlacement & { amounts: Float64Array })[]
): Map<NcbiId, Float64Array> {
    const result = new Map<NcbiId, Float64Array>();
    const add = (family: NcbiId, amounts: Float64Array) => {
        if (family > 0) {
            const row = result.get(family) ?? new Float64Array(amounts.length);
            result.set(family, row);
            amounts.forEach((amount, sample) => row[sample] += amount);
        }
    };

    speciesAmounts.forEach((amounts, species) => add(ranks.family[species], amounts));
    for (const { species, family, amounts } of peptides) {
        if (species.length === 0) {
            add(family, amounts);
        }
    }
    return result;
}
