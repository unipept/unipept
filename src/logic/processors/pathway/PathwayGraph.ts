import * as d3 from "d3";
import type { PathwayNode, PathwayStepsData } from "@/logic/communicators/PathwayPilotCommunicator";

/** A substance on the map of KEGG. */
export interface PathwaySubstance {
    id: number;
    name: string;
    /** The place on the map. */
    x: number;
    y: number;
}

/** A step of a pathway on the map of KEGG, where substances change into others. */
export interface PathwayStep {
    /** The EC numbers that can do this step. Empty when KEGG gives no complete number. */
    enzymes: string[];
    /** The ids of the substances. */
    substrates: number[];
    products: number[];
    /** Whether it also goes the other way, or whether that is not known. */
    isReversible: boolean;
    x: number;
    y: number;
}

export interface PathwayGraph {
    substances: Map<number, PathwaySubstance>;
    steps: PathwayStep[];
}

/** The size of the image of KEGG, compared with the coordinates on the map. */
const IMAGE_SCALE = 2;

/** The steps of a pathway and the substances between them. */
export function pathwayGraph({ nodes, steps }: PathwayStepsData): PathwayGraph {
    const ids = new Set(steps.flatMap(({ substrates, products }) => [...substrates, ...products]));
    return {
        substances: new Map([...ids].map(id =>
            [id, { id, name: nodes[id].info.compounds[0]?.name ?? "", ...placeOf(nodes[id]) }])),
        steps: steps.map(({ nodes: [id], substrates, products, direction }) => ({
            enzymes: nodes[id].info.ecNumbers.map(enzyme => enzyme.id).filter(enzyme => !enzyme.includes("-")),
            substrates,
            products,
            isReversible: direction !== "forward",
            ...placeOf(nodes[id])
        }))
    };
}

/** The middle of a circle, a rectangle or a line of points. */
function placeOf({ x, y, x1, x2, y1, y2, points }: PathwayNode): { x: number, y: number } {
    const line = points?.split(",").map(Number);
    const horizontal = line?.filter((_, i) => i % 2 === 0) ?? [x1 ?? x!, x2 ?? x!];
    const vertical = line?.filter((_, i) => i % 2 === 1) ?? [y1 ?? y!, y2 ?? y!];
    return { x: d3.mean(horizontal)! / IMAGE_SCALE, y: d3.mean(vertical)! / IMAGE_SCALE };
}

/** The part of the protein of a pathway that needs a place on the map, for a drawing that shows more than a corner. */
const ENOUGH = 2 / 3;

/**
 * The enzymes of a pathway without a place on the map, the largest one first. KEGG can count an enzyme to a pathway
 * without drawing it.
 *
 * @param amounts how much there is of every enzyme of the pathway
 */
export function enzymesWithoutPlace(
    { steps }: PathwayGraph, amounts: Map<string, number>
): { missing: string[], isEnough: boolean } {
    const onMap = new Set(steps.flatMap(({ enzymes }) => enzymes));
    const missing = [...amounts].filter(([enzyme, amount]) => amount > 0 && !onMap.has(enzyme))
        .sort(([, a], [, b]) => b - a);
    const share = d3.sum(missing, ([, amount]) => amount) / (d3.sum(amounts.values()) || 1);
    return { missing: missing.map(([enzyme]) => enzyme), isEnough: share <= 1 - ENOUGH };
}
