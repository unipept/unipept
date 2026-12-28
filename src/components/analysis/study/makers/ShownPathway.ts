import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { PathwayMaker, PathwayShare } from "@/logic/processors/study/PathwayMakers";

export type MicrobeKind = "species" | "family";

/** A pathway with its names, and with the part that every species and family makes. */
export interface ShownPathway extends PathwayShare {
    name: string;
    /** The names of other pathways that are largely the same proteins. */
    otherNames: string[];
    makers: Record<MicrobeKind, Map<NcbiId, PathwayMaker>>;
}

/** A cell of a row: what a species or family makes of the pathway. */
export interface RowPart {
    averages: [number, number];
    change?: { change: number, isClear: boolean };
    /** The largest share of the row. */
    largest: number;
    /** The rest: all other species and what is unknown, together. */
    isRest?: boolean;
}

/** The parts of a pathway that these species or families make, and what is left of it. */
function rowParts(
    { averages, makers }: ShownPathway, kind: MicrobeKind, microbes: { id: NcbiId }[]
): { parts: RowPart[], rest: RowPart } {
    const own = microbes.map(({ id }) => makers[kind].get(id) ?? { averages: [0, 0] as [number, number], change: undefined });
    const restOf = (group: 0 | 1) => {
        const rest = averages[group] - own.reduce((sum, part) => sum + part.averages[group], 0);
        // What is left can only come from rounding
        return rest < 1e-9 ? 0 : rest;
    };
    const rest: [number, number] = [restOf(0), restOf(1)];
    const largest = Math.max(...rest, ...own.flatMap(part => part.averages));
    return {
        parts: own.map(part => ({ averages: part.averages, change: part.change, largest })),
        rest: { averages: rest, largest, isRest: true }
    };
}

/** The rest is worth a column when it is at least a tenth of a pathway. */
const isLargeRest = ({ averages }: ShownPathway, { averages: rest }: RowPart) =>
    rest.some((share, group) => share > 0 && share >= averages[group] / 10);

/** The cells of all rows, with the rest at the end of each when it is large in one of them. */
export function makerRows(pathways: ShownPathway[], kind: MicrobeKind, microbes: { id: NcbiId }[]) {
    const rows = pathways.map(pathway => ({ pathway, ...rowParts(pathway, kind, microbes) }));
    const hasRest = rows.some(({ pathway, rest }) => isLargeRest(pathway, rest));
    return {
        hasRest,
        rows: rows.map(({ pathway, parts, rest }) => ({ pathway, parts: hasRest ? [...parts, rest] : parts }))
    };
}

/** The name of the last column. */
export const REST = "Other or unknown";
