import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";
import { plural } from "@/logic/utils/Formatting";

/** The names of the ranks. */
export const RANK_NAMES: Record<TaxonRank, { one: string, many: string }> = {
    species: { one: "species", many: "species" },
    genus: { one: "genus", many: "genera" },
    family: { one: "family", many: "families" },
    order: { one: "order", many: "orders" },
    class: { one: "class", many: "classes" },
    phylum: { one: "phylum", many: "phyla" }
};
/** The name of a rank with a capital. */
export const rankTitle = (rank: TaxonRank): string => RANK_NAMES[rank].one.replace(/^./, first => first.toUpperCase());

/** The ranks on a page that has only two of them, and the choices of its control. */
export type MicrobeKind = "species" | "family";
export const MICROBE_KINDS: { value: MicrobeKind, title: string }[] = [
    { value: "species", title: "Species" }, { value: "family", title: "Families" }
];

/** The text for a rank at which no microbe is known. */
export const noTaxaText = (rank: TaxonRank): string => rank === "species"
    ? "No microbe has enough peptides of its own to tell its species. Choose a higher rank."
    : `We do not know the ${RANK_NAMES[rank].one} of any microbe.`;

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

/** How many taxa of a rank were tested together, for example "4 species". */
export const testsText = (rank: TaxonRank, taxa: ShownTaxon[]): string =>
    plural(taxa.filter(({ change }) => change).length, RANK_NAMES[rank].one, RANK_NAMES[rank].many);

export const isSpecies = (taxon: ShownTaxon): taxon is ShownSpecies => taxon.kind === "species";
