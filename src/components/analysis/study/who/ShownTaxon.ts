import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";
import type { OtherRank } from "@/logic/processors/taxonomic/RankAmounts";

/** A rank at which the pages can show the microbes. */
export type TaxonRank = "species" | "family" | OtherRank;

/** The names of the ranks, from low to high. */
export const RANK_NAMES: Record<TaxonRank, { one: string, many: string }> = {
    species: { one: "species", many: "species" },
    genus: { one: "genus", many: "genera" },
    family: { one: "family", many: "families" },
    order: { one: "order", many: "orders" },
    class: { one: "class", many: "classes" },
    phylum: { one: "phylum", many: "phyla" }
};

/** A species, or a taxon of another rank, with all that the pages tell about it. */
export interface ShownTaxon extends TaxonPart {
    kind: TaxonRank;
    name: string;
    /** Its colour in all pictures. The smaller ones have none: a picture shows them together. */
    color?: string;
    /** The result of the test. Not there when there is too little of it, or when the groups are too small. */
    change?: AmountChange<NcbiId>;
    /** How it changes next to the one in the middle, or next to the other one of two. Not there for a species. */
    nextToMiddle?: AmountChange<NcbiId>;
}

export interface ShownSpecies extends ShownTaxon {
    kind: "species";
    /** The id of its family, or 0. */
    family: NcbiId;
    familyName: string;
    /** The number of peptides that match no other species. */
    ownPeptides: number;
}

export interface ShownFamily extends ShownTaxon {
    kind: "family";
}

export const isSpecies = (taxon: ShownTaxon): taxon is ShownSpecies => taxon.kind === "species";
