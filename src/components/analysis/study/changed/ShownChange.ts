import type { FamilyChanges, FunctionChange, ProteinChange } from "@/logic/processors/study/ProteinChanges";

/** A clear change with the names that the page shows. */
export interface ShownChange extends ProteinChange {
    /** The annotation that gives the change its name. */
    main: FunctionChange;
    name: string;
    /** The kind and the number that belong to the name, for example "Enzyme 2.3.1.54". */
    code: string;
    /** For a pathway that is nearly all one enzyme, the name of the pathway. The change then has the name of the enzyme. */
    mostOf?: string;
    familyName: string;
    others: (FunctionChange & { name: string })[];
    makers: ShownMakers;
}

export interface ShownFamilyChanges extends FamilyChanges {
    name: string;
}

/** The species that makes most of it: one name, or one for each group when they differ. */
export type ShownMakers = { species: string, group?: string }[] | "several" | "unknown";
