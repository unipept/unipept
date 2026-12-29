import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { UNKNOWN } from "@/logic/ontology/taxonomic/TaxonRanks";

/** A species needs this many peptides that point to it alone. A genus or family needs as many without a recognised species. */
const MIN_PEPTIDES = 5;
/**
 * A species stays possible when it occurs in this share of the number of peptides of a recognised species. That is the
 * recognised species of its genus that occurs in the most peptides.
 */
const RELATIVE_SHARE = 0.95;
/** A species is a stand-in when it has this many near misses for every peptide that points to it alone. */
const STAND_IN_RATIO = 0.5;
/** A family needs this share of the peptides of the largest family in its phylum, and a genus of the largest one in its family. */
const SHARE_OF_LARGEST = 0.1;

export enum SpeciesRole {
    /** Too little shows that the species is in the samples. */
    None,
    Recognised,
    /** A close relative of a recognised species. It occurs in nearly as many peptides, so it is not ruled out. */
    Relative,
    /** It probably takes the place of a species that is not in UniProtKB. Only its genus and its family can be right. */
    StandIn
}

/** Where a peptide belongs. */
export interface PeptidePlacement {
    /** The species that the peptide can come from, sorted by id. Empty when none of its species is recognised. */
    species: NcbiId[];
    /** The one family that the peptide can come from, or 0. */
    family: NcbiId;
}

/**
 * The species and families that all samples of a project together show to be there. A peptide that many species share
 * says little alone, but the other peptides tell which of those species are in the samples.
 *
 * Give every peptide once, also when it is in several samples. Its taxa are those of the proteins that it matches. A near
 * miss is a peptide that matches no protein, unless one amino acid is replaced.
 */
export default class RecognisedTaxa {
    private readonly pointingTo: Uint32Array;
    private readonly roles: Uint8Array;
    private readonly genera: Uint8Array;
    private readonly families: Uint8Array;

    constructor(
        private readonly ranks: TaxonRanks,
        peptides: NcbiId[][],
        nearMisses: NcbiId[][]
    ) {
        this.pointingTo = countPointingTo(ranks.species, peptides);
        this.roles = speciesRoles(ranks, this.pointingTo, peptides, nearMisses);
        this.genera = this.recognise(peptides, ranks.genus, ranks.family);
        this.families = this.recognise(peptides, ranks.family, ranks.phylum);
    }

    public roleOf(species: NcbiId): SpeciesRole {
        return this.roles[species] ?? SpeciesRole.None;
    }

    /** The number of peptides that point to the species alone. */
    public ownPeptides(species: NcbiId): number {
        return this.pointingTo[species] ?? 0;
    }

    /**
     * Whether peptides without a recognised species can be placed at the family. A family whose peptides all have a
     * recognised species is not recognised itself.
     */
    public isRecognisedFamily(family: NcbiId): boolean {
        return this.families[family] === 1;
    }

    /**
     * The species and the family of a peptide with these taxa. Without a recognised species, the recognised families
     * decide.
     */
    public place(taxa: NcbiId[]): PeptidePlacement {
        const species = new Set<NcbiId>();
        const families = new Set<NcbiId>();

        for (const taxon of taxa) {
            const taxonSpecies = this.ranks.species[taxon];
            const role = this.roleOf(taxonSpecies);

            if (role === SpeciesRole.Recognised || role === SpeciesRole.Relative) {
                species.add(taxonSpecies);
            }
            if (role !== SpeciesRole.None) {
                families.add(this.ranks.family[taxon]);
            }
        }

        if (this.hasRecognisedSpecies(taxa)) {
            return { species: [...species].sort((a, b) => a - b), family: onlyOne(families) };
        }
        return { species: [], family: onlyOne(this.recognisedFamilies(taxa)) };
    }

    /** The recognised families that a peptide with these taxa can come from. */
    public recognisedFamilies(taxa: NcbiId[]): Set<NcbiId> {
        return new Set(taxa.map(taxon => this.ranks.family[taxon]).filter(family => this.isRecognisedFamily(family)));
    }

    /**
     * The genus of a peptide without a recognised species, or 0. All its taxa must be in the genus, and the genus and its
     * family must be recognised.
     */
    public genusOf(taxa: NcbiId[]): NcbiId {
        const genus = sharedBy(taxa, this.ranks.genus);
        return this.genera[genus] === 1 && this.isRecognisedFamily(this.ranks.family[genus]) ? genus : 0;
    }

    /**
     * Whether a peptide without a recognised species fits animals and plants only. The recognised families decide, or
     * all taxa when none of their families is recognised.
     */
    public fitsAnimalsAndPlantsOnly(taxa: NcbiId[]): boolean {
        const families = [...this.recognisedFamilies(taxa)];
        const possible = families.length > 0
            ? families
            : taxa.filter(taxon => (this.ranks.species[taxon] ?? UNKNOWN) !== UNKNOWN);
        return possible.length > 0 && possible.every(taxon => this.ranks.isAnimalOrPlant[taxon]);
    }

    private hasRecognisedSpecies(taxa: NcbiId[]): boolean {
        return taxa.some(taxon => this.roleOf(this.ranks.species[taxon]) === SpeciesRole.Recognised);
    }

    /**
     * A family is recognised by the peptides that point to it alone. Enough of them must have no recognised species,
     * and it may not be much smaller than the largest family in its phylum: next to a large family, others get a few
     * peptides by chance. The same holds for a genus in its family.
     *
     * @param above the higher taxon in which every family or genus is compared with the largest one
     */
    private recognise(peptides: NcbiId[][], atRank: Int32Array, above: Int32Array): Uint8Array {
        const all = new Uint32Array(atRank.length);
        const withoutSpecies = new Uint32Array(atRank.length);
        for (const taxa of peptides) {
            const only = sharedBy(taxa, atRank);
            if (only) {
                all[only]++;
                if (!this.hasRecognisedSpecies(taxa)) {
                    withoutSpecies[only]++;
                }
            }
        }

        const largest = new Uint32Array(atRank.length);
        all.forEach((count, id) => {
            largest[above[id]] = Math.max(largest[above[id]], count);
        });
        return new Uint8Array(atRank.length).map((_, id) =>
            Number(withoutSpecies[id] >= MIN_PEPTIDES && all[id] >= SHARE_OF_LARGEST * largest[above[id]])
        );
    }
}

/** What every species is to the samples. The index is the id of the species. */
function speciesRoles(
    { species, genus }: TaxonRanks,
    pointingTo: Uint32Array,
    peptides: NcbiId[][],
    nearMisses: NcbiId[][]
): Uint8Array {
    const occurrences = countSpecies(species, peptides);
    const missed = countSpecies(species, nearMisses);

    const roles = new Uint8Array(species.length);
    const mostInGenus = new Uint32Array(species.length);
    pointingTo.forEach((count, id) => {
        if (count < MIN_PEPTIDES) {
            return;
        }
        if (missed[id] >= STAND_IN_RATIO * count) {
            roles[id] = SpeciesRole.StandIn;
            return;
        }
        roles[id] = SpeciesRole.Recognised;
        mostInGenus[genus[id]] = Math.max(mostInGenus[genus[id]], occurrences[id]);
    });

    occurrences.forEach((count, id) => {
        const most = mostInGenus[genus[id]];
        if (genus[id] && most && roles[id] === SpeciesRole.None && count >= RELATIVE_SHARE * most) {
            roles[id] = SpeciesRole.Relative;
        }
    });
    return roles;
}

/** Counts how many peptides point to every species alone. */
function countPointingTo(species: Int32Array, peptides: NcbiId[][]): Uint32Array {
    const counts = new Uint32Array(species.length);
    for (const taxa of peptides) {
        const only = sharedBy(taxa, species);
        if (only) {
            counts[only]++;
        }
    }
    return counts;
}

/** Counts in how many peptides every species occurs. */
function countSpecies(species: Int32Array, peptides: NcbiId[][]): Uint32Array {
    const counts = new Uint32Array(species.length);
    const lastPeptide = new Uint32Array(species.length);
    peptides.forEach((taxa, index) => {
        for (const taxon of taxa) {
            const id = species[taxon];
            if (id > 0 && lastPeptide[id] !== index + 1) {
                lastPeptide[id] = index + 1;
                counts[id]++;
            }
        }
    });
    return counts;
}

/**
 * The species, genus or family that all taxa have. It is 0 when they have different ones, or when one has none. A taxon
 * that is not in the ontology is ignored.
 */
function sharedBy(taxa: NcbiId[], atRank: Int32Array): NcbiId {
    let shared = 0;
    for (const taxon of taxa) {
        const id = atRank[taxon] ?? UNKNOWN;
        if (id === UNKNOWN) {
            continue;
        }
        if (id === 0 || (shared !== 0 && shared !== id)) {
            return 0;
        }
        shared = id;
    }
    return shared;
}

function onlyOne(ids: Set<NcbiId>): NcbiId {
    const [first] = ids;
    return ids.size === 1 ? first : 0;
}
