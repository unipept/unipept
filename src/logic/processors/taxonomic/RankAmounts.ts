import type { NcbiId, NcbiRank, NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import type TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { atRank } from "@/logic/ontology/taxonomic/TaxonRanks";

/** The ranks next to species and family, from low to high. */
export const OTHER_RANKS = ["genus", "order", "class", "phylum"] as const;
export type OtherRank = typeof OTHER_RANKS[number];
/** The ranks at which the pages can show the microbes, from low to high. */
export const TAXON_RANKS = ["species", "genus", "family", "order", "class", "phylum"] as const;
export type TaxonRank = typeof TAXON_RANKS[number];
/** All ranks for which there are amounts. */
export type AmountRank = TaxonRank | "domain";
/** The amounts of every taxon, per rank. */
export type RankAmounts = Record<OtherRank | "domain", Map<NcbiId, Float64Array>>;

/** A peptide without a recognised species. */
interface UnnamedPeptide {
    /** The recognised genus that all its taxa are in, or 0. */
    genus: NcbiId;
    /** The recognised families that it can come from. */
    families: Set<NcbiId>;
    /** The amount in each sample. */
    amounts: Float64Array;
}

/**
 * How much there is of every genus, order, class, phylum and domain in every sample. It has the amounts of its
 * species. It also has the peptides without a recognised species that can only come from it. So a peptide that two species
 * share can have a genus, and one that two families share can have an order.
 *
 * @param taxa all taxa of the peptides
 * @param speciesAmounts for every species its amount in each sample
 * @param isCounted whether a species or family counts, for example only when it is a microbe
 */
export function rankAmounts(
    ranks: TaxonRanks,
    taxa: Pick<NcbiTaxon, "id" | "lineage">[],
    speciesAmounts: Map<NcbiId, Float64Array>,
    peptides: UnnamedPeptide[],
    isCounted: (id: NcbiId) => boolean = () => true
): RankAmounts {
    const lineages = new Map<NcbiId, NcbiId[]>();
    for (const { id, lineage } of taxa) {
        lineages.set(ranks.species[id], lineage).set(ranks.family[id], lineage);
    }
    /** The taxon at the rank that a species or a family is in, or 0. It is also 0 when it does not count. */
    const above = (id: NcbiId, rank: keyof RankAmounts) =>
        isCounted(id) ? atRank(lineages.get(id)!, rank as NcbiRank) : 0;

    return Object.fromEntries([...OTHER_RANKS, "domain" as const].map(rank => {
        const rows = new Map<NcbiId, Float64Array>();
        const add = (id: NcbiId, amounts: Float64Array) => {
            if (id > 0) {
                const row = rows.get(id) ?? new Float64Array(amounts.length);
                rows.set(id, row);
                amounts.forEach((amount, sample) => row[sample] += amount);
            }
        };
        speciesAmounts.forEach((amounts, species) => add(above(species, rank), amounts));
        for (const { genus, families, amounts } of peptides) {
            const [taxon = 0, ...others] = rank === "genus"
                ? [isCounted(ranks.family[genus]) ? genus : 0]
                : new Set([...families].map(family => above(family, rank)));
            if (others.length === 0) {
                add(taxon, amounts);
            }
        }
        return [rank, rows];
    })) as RankAmounts;
}
