import { lineageTaxon, type NcbiId, NcbiRank, type NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";

const RANKS = Object.values(NcbiRank);
const FAMILY = RANKS.indexOf(NcbiRank.Family);

/** The value for a taxon that is not in the ontology. */
export const UNKNOWN = -1;

/**
 * The species, genus, family and phylum of taxa. Every array has the id of a taxon as its index, so that a lookup is
 * fast enough for the millions of matches of a large project. The value is 0 when the taxon has no such rank.
 */
export default class TaxonRanks {
    /** The species of every taxon, or UNKNOWN. */
    public readonly species: Int32Array;
    /** The family of every taxon and of every species, or UNKNOWN. */
    public readonly family: Int32Array;
    /** The genus of every species. */
    public readonly genus: Int32Array;
    /** The phylum of every family. Without a phylum it is the nearest rank above the family. */
    public readonly phylum: Int32Array;

    /**
     * Give all taxa of the peptides. A taxon that is missing here is ignored later, so that a shared peptide can seem to
     * point to one species.
     */
    constructor(taxa: Pick<NcbiTaxon, "id" | "lineage">[]) {
        const size = taxa.reduce((max, { id, lineage }) => Math.max(max, id, ...lineage.map(lineageTaxon)), 0) + 1;
        this.species = new Int32Array(size).fill(UNKNOWN);
        this.family = new Int32Array(size).fill(UNKNOWN);
        this.genus = new Int32Array(size);
        this.phylum = new Int32Array(size);

        for (const { id, lineage } of taxa) {
            const species = atRank(lineage, NcbiRank.Species);
            const family = atRank(lineage, NcbiRank.Family);
            this.species[id] = species;
            this.family[id] = family;
            if (species) {
                this.genus[species] = atRank(lineage, NcbiRank.Genus);
                this.family[species] = family;
            }
            if (family) {
                this.phylum[family] = atRank(lineage, NcbiRank.Phylum) || nearestAbove(lineage, FAMILY);
            }
        }
    }
}

/** The taxon of a lineage at a rank, or 0. */
function atRank(lineage: (NcbiId | null)[], rank: NcbiRank): NcbiId {
    return lineageTaxon(lineage[RANKS.indexOf(rank)]);
}

function nearestAbove(lineage: (NcbiId | null)[], index: number): NcbiId {
    return lineage.slice(0, index).map(lineageTaxon).findLast(id => id !== 0) ?? 0;
}
