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

/** The taxa at the ranks next to species and family that a species or a peptide belongs to. A rank without one has 0. */
export type HigherTaxa = Record<OtherRank | "domain", NcbiId>;

/** A peptide without a recognised species. */
interface UnnamedPeptide {
    /** The recognised genus that all its taxa are in, or 0. */
    genus: NcbiId;
    /** The recognised families that it can come from. */
    families: Set<NcbiId>;
}

const forRanks = <T>(create: (rank: OtherRank | "domain") => T) =>
    Object.fromEntries([...OTHER_RANKS, "domain" as const].map(rank => [rank, create(rank)])) as Record<OtherRank | "domain", T>;

/**
 * Finds the higher taxa of species, and of peptides without a recognised species. Such a peptide belongs to a taxon when
 * it can only come from it. So a peptide that two species share can have a genus, and one that two families share can
 * have an order.
 *
 * @param taxa all taxa of the peptides
 */
export function higherTaxa(ranks: TaxonRanks, taxa: Pick<NcbiTaxon, "id" | "lineage">[]) {
    const lineages = new Map<NcbiId, NcbiId[]>();
    for (const { id, lineage } of taxa) {
        lineages.set(ranks.species[id], lineage).set(ranks.family[id], lineage);
    }
    /** The taxon at the rank that a species or a family is in, or 0. */
    const above = (id: NcbiId, rank: OtherRank | "domain") => atRank(lineages.get(id)!, rank as NcbiRank);

    return {
        ofSpecies: (species: NcbiId): HigherTaxa => forRanks(rank => above(species, rank)),
        ofPeptide: ({ genus, families }: UnnamedPeptide): HigherTaxa => forRanks(rank => {
            const [taxon = 0, ...others] = rank === "genus"
                ? [genus]
                : new Set([...families].map(family => above(family, rank)));
            return others.length === 0 ? taxon : 0;
        })
    };
}

/**
 * How much there is of every genus, order, class, phylum and domain in every sample.
 *
 * @param parts the amounts in each sample of the species, and of the peptides without a recognised species
 */
export function rankAmounts(parts: { higherTaxa: HigherTaxa, amounts: Float64Array }[]): RankAmounts {
    return forRanks(rank => {
        const rows = new Map<NcbiId, Float64Array>();
        for (const { higherTaxa: { [rank]: id }, amounts } of parts) {
            if (id > 0) {
                const row = rows.get(id) ?? new Float64Array(amounts.length);
                rows.set(id, row);
                amounts.forEach((amount, sample) => row[sample] += amount);
            }
        }
        return rows;
    });
}
