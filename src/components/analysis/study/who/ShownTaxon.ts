import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";

/** A species or a family with all that the page tells about it. */
export interface ShownTaxon extends TaxonPart {
    kind: "species" | "family";
    name: string;
    /** The result of the test. Not there when there is too little of it, or when the groups are too small. */
    change?: AmountChange<NcbiId>;
}

export interface ShownSpecies extends ShownTaxon {
    kind: "species";
    /** Its colour in all pictures of the page. */
    color: string;
    /** The id of its family, or 0. */
    family: NcbiId;
    familyName: string;
    /** The number of peptides that match no other species. */
    ownPeptides: number;
}

export interface ShownFamily extends ShownTaxon {
    kind: "family";
    /** How it changes next to the family in the middle, or next to the other one of two families. */
    nextToMiddle?: AmountChange<NcbiId>;
}
