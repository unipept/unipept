import * as d3 from "d3";
import { layoutPart } from "./PartLayout";
import type { PartLayout } from "./PartLayout";
import type { PathwayGraph } from "./PathwayGraph";
import { connectedParts, connectingSteps, seenSteps, stepsByImportance, withBestPlaces } from "./StepChoice";
import type { EnzymeAmount, StepBox, StepsPerEnzyme } from "./StepChoice";

/** A rectangle, with its upper left corner. */
interface Rectangle {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface DrawnStep extends Rectangle {
    step: StepBox;
}

export interface DrawnSubstance extends Rectangle {
    /** The number of the substance on the map. KEGG can have the same substance at several places. */
    id: number;
    name: string;
    /** The name in one or two lines. Empty when KEGG gives no name. */
    lines: string[];
}

export interface DrawnArrow {
    /** The line, and the triangles at its ends, as SVG paths. */
    line: string;
    heads: string;
    /** Whether the step was seen. */
    isSeen: boolean;
}

/** A pathway with the place of everything, in pixels. */
export interface PathwayDrawing {
    width: number;
    height: number;
    steps: DrawnStep[];
    substances: DrawnSubstance[];
    arrows: DrawnArrow[];
    /** The number of enzymes that are drawn, and that are seen in the whole pathway. */
    shown: number;
    seen: number;
}

/** The room around a connected part. */
const PART_GAP = 40;
/** The most steps in a drawing of the main steps, and the number that is tried. */
const MAX_STEPS = 14;
const MAX_TRIES = 27;

/** How much wider everything can become to fill the width. */
const MAX_STRETCH = 1.5;

interface DrawingSize {
    width: number;
    height: number;
}

/**
 * Draws a pathway with the enzymes that are seen.
 *
 * @param size the drawing is not wider, unless one part does not fit, and with the main steps it is not higher either.
 *     When it is filled, a drawing that is less wide becomes wider
 * @param all draws all steps that are seen. Without it, these are the most important ones that fit
 * @returns nothing when none of the enzymes of the pathway is seen
 */
export function drawPathway(
    graph: PathwayGraph, amounts: Map<string, EnzymeAmount>, size: DrawingSize & { isFilled?: boolean }, all = false
): PathwayDrawing | undefined {
    const perEnzyme: StepsPerEnzyme = d3.group(seenSteps(graph, amounts), ({ enzyme }) => enzyme);
    if (perEnzyme.size === 0) {
        return undefined;
    }
    const byImportance = stepsByImportance(perEnzyme);
    const steps = all ? withBestPlaces(byImportance, perEnzyme) : mainSteps(graph, byImportance, perEnzyme, size);
    const connecting = connectingSteps(graph, amounts, steps);
    const drafts = d3.range(connecting.length, -1, -1).map(count => [...steps, ...connecting.slice(0, count)]);
    const drawn = all ? drafts[0] : drafts.find(own => fits(arrange(graph, own, size, true), size)) ?? steps;
    const parts = arrange(graph, drawn, size);
    // The last improvements can make it a bit wider
    const best = all || fits(parts, size) ? parts : arrange(graph, drawn, size, true);
    return {
        ...toDrawing(size.isFilled ? widened(best, size.width) : best),
        shown: steps.length,
        seen: perEnzyme.size
    };
}

/** From the most important step on, every one for which there is still room. */
function mainSteps(
    graph: PathwayGraph, byImportance: StepBox[], perEnzyme: StepsPerEnzyme, size: DrawingSize
): StepBox[] {
    return byImportance.slice(0, MAX_TRIES).reduce<StepBox[]>((chosen, step) => {
        if (chosen.length === MAX_STEPS) {
            return chosen;
        }
        const more = withBestPlaces([...chosen, step], perEnzyme);
        return chosen.length === 0 || fits(arrange(graph, more, size, true), size) ? more : chosen;
    }, []);
}

/** A connected part with the place of its upper left corner. */
interface PlacedPart {
    part: PartLayout;
    x: number;
    y: number;
}

/** Puts the connected parts next to and below each other: each as high as possible, then as far to the left. */
function arrange(graph: PathwayGraph, steps: StepBox[], { width }: DrawingSize, isDraft = false): PlacedPart[] {
    const parts = connectedParts(steps).map(own => layoutPart(own, graph.substances, isDraft));
    const placed: PlacedPart[] = [];
    for (const part of d3.sort(parts, ({ wires }) => -wires.length)) {
        const lefts = [0, ...placed.map(other => other.x + other.part.width + PART_GAP)]
            .filter(x => x === 0 || x + part.width <= width);
        const places = lefts.map(x => {
            const isAbove = (other: PlacedPart) =>
                other.x < x + part.width + PART_GAP && x < other.x + other.part.width + PART_GAP;
            return { x, y: d3.max(placed.filter(isAbove), other => other.y + other.part.height + PART_GAP) ?? 0 };
        });
        // A difference of one pixel is no reason to go further to the right
        const best = places.reduce((best, place) =>
            place.y < best.y - 1 || Math.abs(place.y - best.y) <= 1 && place.x < best.x ? place : best);
        placed.push({ part, ...best });
    }
    return placed;
}

const sizeOf = (parts: PlacedPart[]): DrawingSize => ({
    width: d3.max(parts, ({ x, part }) => x + part.width)!,
    height: d3.max(parts, ({ y, part }) => y + part.height)!
});

function fits(parts: PlacedPart[], { width, height }: DrawingSize): boolean {
    const own = sizeOf(parts);
    return own.width <= width && own.height <= height;
}

/** A substance without a name stays round. */
const isDot = ({ lines }: PartLayout["nodes"][number]): boolean => lines?.length === 0;

/** Makes the boxes and the distances between them wider, until the drawing has this width. */
function widened(parts: PlacedPart[], width: number): PlacedPart[] {
    const stretch = Math.min(MAX_STRETCH, Math.max(1, width / sizeOf(parts).width));
    return parts.map(({ part, x, y }) => ({
        x: stretch * x,
        y,
        part: {
            ...part,
            width: stretch * part.width,
            nodes: part.nodes.map(node => ({
                ...node, x: stretch * node.x, width: isDot(node) ? node.width : stretch * node.width
            })),
            wires: part.wires.map(wire => ({ ...wire, path: wire.path.map(node => ({ ...node, x: stretch * node.x })) }))
        }
    }));
}

function toDrawing(parts: PlacedPart[]) {
    const nodes = parts.flatMap(({ part, x, y }) => part.nodes.map(node => ({
        ...node,
        place: { x: x + node.x - node.width / 2, y: y + node.y - node.height / 2, width: node.width, height: node.height }
    })));
    return {
        ...sizeOf(parts),
        steps: nodes.flatMap(({ step, place }): DrawnStep[] => step ? [{ ...place, step }] : []),
        substances: nodes.flatMap(({ substance, lines, place }): DrawnSubstance[] =>
            substance ? [{ ...place, id: substance.id, name: substance.name, lines: lines! }] : []),
        arrows: parts.flatMap(({ part, x, y }) => part.wires.map(wire => drawArrow(wire, x, y)))
    };
}

/** A line that only bends between two rows, so that it never runs over a box. */
function drawArrow({ path, step, isOfSubstrate }: PartLayout["wires"][number], left: number, top: number): DrawnArrow {
    const number = (value: number) => value.toFixed(1);
    const points = path.map((node, i) => ({
        x: node.x + left,
        // From the lower side of the first box, through the rows, to the upper side of the last one
        from: top + (i === 0 ? node.y + node.height / 2 : node.top),
        to: top + (i === path.length - 1 ? node.y - node.height / 2 : node.bottom)
    }));
    const line = points.map(({ x, from, to }, i) => {
        const before = points[i - 1];
        const middle = i > 0 ? number((before.to + from) / 2) : "";
        const start = i === 0
            ? `M${number(x)} ${number(from)}`
            : `C${number(before.x)} ${middle} ${number(x)} ${middle} ${number(x)} ${number(from)}`;
        return to > from + 0.05 ? `${start}V${number(to)}` : start;
    }).join("");

    const isFromSubstance = path[0].substance !== undefined;
    // There is a head at what the step can make. At the box, there is only one when the line runs upwards into it
    const isAtSubstance = !isOfSubstrate || step.isReversible;
    const isAtBox = isOfSubstrate && !isFromSubstance;
    const start = points[0], end = points.at(-1)!;
    return {
        line,
        heads: ((isFromSubstance ? isAtSubstance : isAtBox) ? `M${number(start.x)} ${number(start.from)}l-4 8h8Z` : "")
            + ((isFromSubstance ? isAtBox : isAtSubstance) ? `M${number(end.x)} ${number(end.to)}l-4 -8h8Z` : ""),
        isSeen: step.isSeen
    };
}
