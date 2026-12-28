import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText, shortName, verdictText } from "@/logic/processors/study/ChangeWords";
import type { MainMaker, PathwayMaker, PathwayShare } from "@/logic/processors/study/PathwayMakers";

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
    /** The share with the largest disc of the row. */
    largest: number;
    /** The rest: all other species and what is unknown, together. */
    isRest?: boolean;
}

/**
 * The numbers behind a disc: both shares, and whether the change is clear. The rest has no test.
 *
 * @param canTest whether the groups are large enough for a test
 */
export const partText = ({ averages, change, isRest }: Omit<RowPart, "largest">, canTest: boolean): string =>
    [averages.map(shareText).join(" → "), ...canTest && !isRest ? [verdictText(change)] : []].join(", ");

/** The parts of a pathway that these species or families make, and what is left of it. */
function rowParts(
    { averages, makers }: ShownPathway, kind: MicrobeKind, microbes: { id: NcbiId }[], isPage: boolean
): { parts: RowPart[], rest: RowPart } {
    const own = microbes.map(({ id }) => makers[kind].get(id) ?? { averages: [0, 0] as [number, number], change: undefined });
    const restOf = (group: 0 | 1) => {
        const rest = averages[group] - own.reduce((sum, part) => sum + part.averages[group], 0);
        // What is left can only come from rounding
        return rest < 1e-9 ? 0 : rest;
    };
    const rest: [number, number] = [restOf(0), restOf(1)];
    const drawn = isPage ? [...makers[kind].values()].flatMap(part => part.averages) : [...rest, ...own.flatMap(part => part.averages)];
    const largest = Math.max(...drawn);
    return {
        parts: own.map(part => ({ averages: part.averages, change: part.change, largest })),
        rest: { averages: rest, largest, isRest: true }
    };
}

/** The rest is worth a column when it is at least a tenth of a pathway. */
const isLargeRest = ({ averages }: ShownPathway, { averages: rest }: RowPart) =>
    rest.some((share, group) => share > 0 && share >= averages[group] / 10);

/**
 * The cells of all rows, with the rest at the end of each when it is large in one of them.
 *
 * @param isPage whether these are some of many species or families. The discs then have the same scale on all pages, and
 *     the rest is too large to draw.
 */
export function makerRows(pathways: ShownPathway[], kind: MicrobeKind, microbes: { id: NcbiId }[], isPage = false) {
    const rows = pathways.map(pathway => ({ pathway, ...rowParts(pathway, kind, microbes, isPage) }));
    const hasRest = rows.some(({ pathway, rest }) => isLargeRest(pathway, rest));
    return {
        hasRest,
        rows: rows.map(({ pathway, parts, rest }) => ({ pathway, parts: hasRest ? [...parts, rest] : parts }))
    };
}

/**
 * The species or families that make a part of these pathways, the one that makes most of them first. Every pathway counts
 * as much, so a large one does not decide the order.
 */
export function mainMakers<T extends { id: NcbiId }>(pathways: ShownPathway[], kind: MicrobeKind, microbes: T[]): T[] {
    const partOf = ({ id }: T) => d3.sum(pathways, ({ averages, makers }) =>
        Math.max(0, ...makers[kind].get(id)?.averages ?? []) / Math.max(...averages));
    return d3.sort(microbes.map(microbe => ({ microbe, part: partOf(microbe) })).filter(({ part }) => part > 0),
        ({ part }) => -part).map(({ microbe }) => microbe);
}

/**
 * The name of who is behind most of a change.
 *
 * @param kind whether there are species, or families only
 */
export function mainMakerName(
    { species, family }: MainMaker, kind: MicrobeKind, nameOf: (id: NcbiId) => string
): { name: string, isSpecies: boolean, isUnknown: boolean } {
    const name = shortName(nameOf(species ?? family));
    const isUnknown = !species && kind === "species";
    return { name: isUnknown ? `Unknown species of ${name}` : name, isSpecies: Boolean(species), isUnknown };
}

/** The name of the last column. */
export const REST = "Other or unknown";
