import { lineageTaxon, type NcbiId, NcbiRank, type NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";

const RANKS = Object.values(NcbiRank);
const FAMILY = RANKS.indexOf(NcbiRank.Family);

const ANIMALS: NcbiId = 33208;
const LAND_PLANTS: NcbiId = 35493;

/** The value for a taxon that is not in the ontology. */
export const UNKNOWN = -1;

/**
 * The species, genus, family and phylum of taxa. Every array has the id of a taxon as its index, so that a lookup is
 * fast enough for the millions of matches of a large project. The value is 0 when the taxon has no such rank.
 */
export default class TaxonRanks {
    /** The species of every taxon, or UNKNOWN. */
    public readonly species: Int32Array;
    /** The family of every taxon, species and genus, or UNKNOWN. */
    public readonly family: Int32Array;
    /** The genus of every taxon and of every species, or UNKNOWN. */
    public readonly genus: Int32Array;
    /** The phylum of every family. Without a phylum it is the nearest rank above the family. */
    public readonly phylum: Int32Array;
    /** Whether a taxon, a species or a family is an animal or a plant, such as the host or its food. Algae are microbes. */
    public readonly isAnimalOrPlant: Uint8Array;

    /**
     * Give all taxa of the peptides. A taxon that is missing here is ignored later, so that a shared peptide can seem
     * to point to one species.
     */
    constructor(taxa: Pick<NcbiTaxon, "id" | "lineage">[]) {
        const size = taxa.reduce((max, { id, lineage }) => Math.max(max, id, ...lineage.map(lineageTaxon)), 0) + 1;
        this.species = new Int32Array(size).fill(UNKNOWN);
        this.family = new Int32Array(size).fill(UNKNOWN);
        this.genus = new Int32Array(size).fill(UNKNOWN);
        this.phylum = new Int32Array(size);
        this.isAnimalOrPlant = new Uint8Array(size);

        for (const { id, lineage } of taxa) {
            const species = atRank(lineage, NcbiRank.Species);
            const genus = atRank(lineage, NcbiRank.Genus);
            const family = atRank(lineage, NcbiRank.Family);
            this.species[id] = species;
            this.genus[id] = genus;
            this.family[id] = family;
            if (species) {
                this.genus[species] = genus;
                this.family[species] = family;
            }
            if (genus) {
                this.family[genus] = family;
            }
            if (family) {
                this.phylum[family] = atRank(lineage, NcbiRank.Phylum) || nearestAbove(lineage, FAMILY);
            }
            if (atRank(lineage, NcbiRank.Kingdom) === ANIMALS || atRank(lineage, NcbiRank.Phylum) === LAND_PLANTS) {
                [id, species, family].filter(taxon => taxon !== 0).forEach(taxon => this.isAnimalOrPlant[taxon] = 1);
            }
        }
    }
}

/** The taxon of a lineage at a rank, or 0. */
export function atRank(lineage: (NcbiId | null)[], rank: NcbiRank): NcbiId {
    return lineageTaxon(lineage[RANKS.indexOf(rank)]);
}

function nearestAbove(lineage: (NcbiId | null)[], index: number): NcbiId {
    return lineage.slice(0, index).map(lineageTaxon).findLast(id => id !== 0) ?? 0;
}
