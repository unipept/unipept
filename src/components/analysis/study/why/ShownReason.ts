import type { PathwayReason, Reason } from "@/logic/processors/study/PathwayReasons";

/** What the colours of the bars stand for. */
export type MicrobeKind = "species" | "family";

/** What one microbe, or a group of them, adds to a change. */
export interface ReasonPart extends Record<Reason, number> {
    name: string;
    color: string;
    /** Its place in the bars and in the legend. */
    place: number;
    /** Whether the name is that of one species. */
    isSpecies: boolean;
    /** Not even the family is known, or the microbe is too rare, so nobody can tell the reason. */
    isUnknown?: boolean;
}

/** The change of a pathway with the names that the page shows. */
export interface ShownReason extends PathwayReason {
    name: string;
    /** The names of the pathways that are the same proteins. */
    otherNames: string[];
    /** The parts of the bars, for each kind of microbe. */
    parts: Record<MicrobeKind, ReasonPart[]>;
}
