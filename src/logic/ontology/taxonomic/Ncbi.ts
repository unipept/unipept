export type NcbiId = number;

/** The root of the taxonomy. */
export const ROOT_ID: NcbiId = 1;

export class NcbiTaxon {
    constructor(
        public readonly id: number,
        public readonly name: string,
        public readonly rank: string,
        public readonly lineage: NcbiId[]
    ) {}
}

/** The page of a taxon in the NCBI Taxonomy Browser. */
export const ncbiUrl = (id: NcbiId) => `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?mode=Info&id=${id}`;

export enum NcbiRank {
    Domain = "domain",
    Realm = "realm",
    Kingdom = "kingdom",
    Subkingdom = "subkingdom",
    Superphylum = "superphylum",
    Phylum = "phylum",
    Subphylum = "subphylum",
    Superclass = "superclass",
    Class = "class",
    Subclass = "subclass",
    Superorder = "superorder",
    Order = "order",
    Suborder = "suborder",
    Infraorder = "infraorder",
    Superfamily = "superfamily",
    Family = "family",
    Subfamily = "subfamily",
    Tribe = "tribe",
    Subtribe = "subtribe",
    Genus = "genus",
    Subgenus = "subgenus",
    SpeciesGroup = "species group",
    SpeciesSubgroup = "species subgroup",
    Species = "species",
    Subspecies = "subspecies",
    Strain = "strain",
    Varietas = "varietas",
    Forma = "forma"
}
