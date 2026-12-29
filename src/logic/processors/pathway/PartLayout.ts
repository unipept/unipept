import * as d3 from "d3";
import type { PathwaySubstance } from "./PathwayGraph";
import type { StepBox } from "./StepChoice";
import { substancesOf } from "./StepChoice";

/** The size of a box, in pixels. */
const BOX = { width: 184, height: 96 };
/** The size of a step that was not seen. */
const UNSEEN_BOX = { width: 132, height: 30 };
const SUBSTANCE = { height: 30, lineHeight: 15, minWidth: 60, padding: 24, letterWidth: 7.1, letters: 24 };
/** The size of a substance without a name. */
const DOT = 12;
/** The room next to a box and between two rows. */
const GAP = { x: 18, y: 26 };
/** The room for an arrow that passes a row. */
const BEND_WIDTH = 10;

/** A box, a substance, or the place where an arrow passes a row. */
interface Node {
    substance?: PathwaySubstance;
    /** The name in one or two lines. Empty when KEGG gives no name. */
    lines?: string[];
    step?: StepBox;
    width: number;
    height: number;
    /** The place on the map of KEGG. */
    mapX: number;
    mapY: number;
    row: number;
    /** The place in the row. */
    order: number;
    /** The middle in the drawing. */
    x: number;
    y: number;
    /** The upper and lower side of the row. */
    top: number;
    bottom: number;
    above: Node[];
    below: Node[];
}

/** An arrow between a step and one of its substances. It runs downwards, unless it closes a circle. */
interface Wire {
    from: Node;
    to: Node;
    step: StepBox;
    /** Whether it connects the step with a substrate. */
    isOfSubstrate: boolean;
    /** All nodes on its way, one for each row. */
    path: Node[];
}

/** The place of every node and arrow in one connected part of a pathway. */
export interface PartLayout {
    nodes: Node[];
    wires: Wire[];
    width: number;
    height: number;
}

/** A step with the direction in which it is drawn. */
interface DirectedStep {
    step: StepBox;
    node: Node;
    /** Whether the products are above the box. */
    isUpwards: boolean;
}

/**
 * Finds a place for the steps and substances of one connected part, in rows from top to bottom. This is the method of
 * Sugiyama: choose the rows, then the order in each row with the fewest crossings, then the places. The map of KEGG
 * decides where there is a choice.
 *
 * @param isDraft a draft has the right rows and nearly the right width, and takes less time
 */
export function layoutPart(
    steps: StepBox[], substances: Map<number, PathwaySubstance>, isDraft = false
): PartLayout {
    const perSubstance = new Map([...new Set(steps.flatMap(substancesOf))]
        .map(id => [id, substanceNode(substances.get(id)!)]));
    const directed = steps.map((step): DirectedStep => ({ step, node: stepNode(step), isUpwards: false }));
    const boxes = [...perSubstance.values(), ...directed.map(({ node }) => node)];
    // From here, circles are cut open
    const fromTop = d3.sort(boxes, ({ mapY }) => mapY, ({ mapX }) => mapX);

    chooseDirections(directed, perSubstance, fromTop);
    const wires = wiresOf(directed, perSubstance);
    closingWires(wires, fromTop).forEach(wire => [wire.from, wire.to] = [wire.to, wire.from]);
    chooseRows(boxes, wires);

    const nodes = [...boxes, ...addBends(wires)];
    const rows = orderedRows(nodes);
    spreadRows(rows, isDraft ? 24 : 160);
    straighten(rows, wires);

    const height = stackRows(rows);
    const left = d3.min(nodes, ({ x, width }) => x - width / 2)!;
    nodes.forEach(node => node.x -= left);
    return { nodes, wires, height, width: d3.max(nodes, ({ x, width }) => x + width / 2)! };
}

const emptyNode = { row: 0, order: 0, x: 0, y: 0, top: 0, bottom: 0 };

function substanceNode(substance: PathwaySubstance): Node {
    const lines = substance.name ? nameLines(substance.name, SUBSTANCE.letters) : [];
    const textWidth = Math.ceil((d3.max(lines, line => line.length) ?? 0) * SUBSTANCE.letterWidth);
    return {
        ...emptyNode,
        substance,
        lines,
        width: lines.length === 0
            ? DOT
            : Math.min(BOX.width, Math.max(SUBSTANCE.minWidth, textWidth + SUBSTANCE.padding)),
        height: lines.length === 0 ? DOT : SUBSTANCE.height + (lines.length - 1) * SUBSTANCE.lineHeight,
        mapX: substance.x,
        mapY: substance.y,
        above: [],
        below: []
    };
}

const stepNode = (step: StepBox): Node =>
    ({ ...emptyNode, ...step.isSeen ? BOX : UNSEEN_BOX, step, mapX: step.x, mapY: step.y, above: [], below: [] });

/** A name in at most two lines, broken at a space if that is possible, and else after another sign. */
export function nameLines(name: string, letters: number): string[] {
    if (name.length <= letters) {
        return [name];
    }
    const breaks = d3.range(3, Math.min(letters + 1, name.length - 2)).filter(place => " -,)".includes(name[place - 1]));
    const cost = (place: number) => {
        const rest = name.length - place;
        if (rest > letters) {
            return 200 - place;
        }
        return Math.max(place, rest) + (name[place - 1] === " " ? 0 : 3);
    };
    const place = d3.least(breaks, cost) ?? letters;
    const second = name.slice(place).trim();
    return [
        name.slice(0, place).trim(),
        second.length > letters ? `${second.slice(0, letters - 1).trim()}…` : second
    ];
}

const wiresOf = (steps: DirectedStep[], perSubstance: Map<number, Node>): Wire[] =>
    steps.flatMap(({ step, node, isUpwards }) => {
        const wire = (substance: number, isOfSubstrate: boolean): Wire => {
            const [from, to] = isOfSubstrate !== isUpwards
                ? [perSubstance.get(substance)!, node]
                : [node, perSubstance.get(substance)!];
            return { from, to, step, isOfSubstrate, path: [] };
        };
        const substrates = step.substrates.map(substance => wire(substance, true));
        const products = step.products.map(substance => wire(substance, false));
        return isUpwards ? [...products, ...substrates] : [...substrates, ...products];
    });

/** The wires that close a circle, when all wires are followed from the top. */
function closingWires(wires: Wire[], fromTop: Node[]): Wire[] {
    const perStart = d3.group(wires, ({ from }) => from);
    const hasAbove = new Set(wires.map(({ to }) => to));
    const closing: Wire[] = [];
    const states = new Map<Node, "open" | "done">();
    const follow = (node: Node) => {
        states.set(node, "open");
        for (const wire of perStart.get(node) ?? []) {
            const state = states.get(wire.to);
            if (state === "open") {
                closing.push(wire);
            } else if (!state) {
                follow(wire.to);
            }
        }
        states.set(node, "done");
    };
    for (const node of [...fromTop.filter(node => !hasAbove.has(node)), ...fromTop]) {
        if (!states.has(node)) {
            follow(node);
        }
    }
    return closing;
}

/**
 * Chooses for each step that goes both ways which side is above. That is as on the map, but it is better that a
 * substance has steps both above and below it, and that there are no circles.
 */
function chooseDirections(steps: DirectedStep[], perSubstance: Map<number, Node>, fromTop: Node[]) {
    const placeOf = (substances: number[], place: "mapX" | "mapY") =>
        d3.mean(substances, substance => perSubstance.get(substance)![place])!;
    /** How far the lower side is really below the upper side on the map. */
    const downwards = ({ step: { substrates, products }, isUpwards }: DirectedStep) => {
        const down = placeOf(products, "mapY") - placeOf(substrates, "mapY")
            + 0.5 * (placeOf(products, "mapX") - placeOf(substrates, "mapX"));
        return isUpwards ? -down : down;
    };
    const flip = (step: DirectedStep) => {
        step.isUpwards = !step.isUpwards;
    };
    const cost = () => {
        const wires = wiresOf(steps, perSubstance);
        const againstMap = steps.filter(step => step.step.isReversible && downwards(step) < 0).length;
        const oneSided = d3.sum(perSubstance.values(), node => {
            const above = wires.filter(({ to }) => to === node).length;
            const below = wires.filter(({ from }) => from === node).length;
            return above + below > 1 && (above === 0 || below === 0) ? 1 : 0;
        });
        return 0.75 * againstMap + 2 * oneSided + 5 * closingWires(wires, fromTop).length;
    };

    const reversible = steps.filter(({ step }) => step.isReversible);
    reversible.filter(step => downwards(step) < 0).forEach(flip);
    // With many of them this takes too long, and the map is good enough
    if (reversible.length >= 30) {
        return;
    }
    const moves = reversible.map(step => [step]);
    if (reversible.length < 16) {
        reversible.forEach((step, i) => {
            const own = new Set(substancesOf(step.step));
            reversible.slice(i + 1)
                .filter(other => substancesOf(other.step).some(substance => own.has(substance)))
                .forEach(other => moves.push([step, other]));
        });
    }
    let lowest = cost();
    for (let round = 0, isBetter = true; isBetter && round < 6; round++) {
        isBetter = false;
        for (const move of moves) {
            move.forEach(flip);
            const own = cost();
            if (own < lowest - 1e-9) {
                lowest = own;
                isBetter = true;
            } else {
                move.forEach(flip);
            }
        }
    }
}

/** Gives every node a row, so that all wires run downwards. The substances are on the even rows, the steps on the odd. */
function chooseRows(nodes: Node[], wires: Wire[]) {
    nodes.forEach(node => node.row = node.step ? 1 : 0);
    for (let isMoved = true; isMoved;) {
        isMoved = false;
        for (const { from, to } of wires) {
            if (to.row <= from.row) {
                to.row = from.row + 1;
                isMoved = true;
            }
        }
    }
    const above = d3.rollup(wires, own => own.map(({ from }) => from), ({ to }) => to);
    const below = d3.rollup(wires, own => own.map(({ to }) => to), ({ from }) => from);
    // Close to the side with most wires, so that the wires are short
    for (let round = 0; round < 6; round++) {
        for (const node of nodes) {
            const up = above.get(node) ?? [], down = below.get(node) ?? [];
            if (down.length > up.length) {
                node.row = d3.min(down, ({ row }) => row)! - 1;
            } else if (up.length > down.length) {
                node.row = d3.max(up, ({ row }) => row)! + 1;
            }
        }
    }
}

/** Adds a node wherever a wire passes a row, and connects all nodes with those in the next row. */
function addBends(wires: Wire[]): Node[] {
    const bends: Node[] = [];
    for (const wire of wires) {
        const { from, to } = wire;
        const passed = d3.range(from.row + 1, to.row).map((row): Node => ({
            ...emptyNode,
            width: BEND_WIDTH,
            height: 0,
            mapX: from.mapX + (to.mapX - from.mapX) * (row - from.row) / (to.row - from.row),
            mapY: 0,
            row,
            above: [],
            below: []
        }));
        bends.push(...passed);
        wire.path = [from, ...passed, to];
        d3.pairs(wire.path).forEach(([upper, lower]) => {
            upper.below.push(lower);
            lower.above.push(upper);
        });
    }
    return bends;
}

const setOrder = (row: Node[]) => row.forEach((node, i) => node.order = i);

/** The number of times that wires cross between a row and the next one. */
function crossingsBelow(row: Node[] = []): number {
    const ends = row.flatMap(upper => upper.below.map(lower => [upper.order, lower.order]));
    return d3.sum(ends, ([upper, lower], i) =>
        ends.slice(i + 1).filter(other => (upper - other[0]) * (lower - other[1]) < 0).length);
}

/** The nodes per row, in the order with the fewest crossings that is found. */
function orderedRows(nodes: Node[]): Node[][] {
    const [first, last] = d3.extent(nodes, ({ row }) => row) as [number, number];
    const rows = d3.range(first, last + 1)
        .map(row => d3.sort(nodes.filter(node => node.row === row), ({ mapX }) => mapX));
    rows.forEach(setOrder);
    const crossingsAround = (i: number) => crossingsBelow(rows[i - 1]) + crossingsBelow(rows[i]);

    let best = rows.map(row => [...row]);
    let fewest = d3.sum(rows, crossingsBelow);
    for (let round = 0; round < 24 && fewest > 0; round++) {
        const isDownwards = round % 2 === 0;
        const places = d3.range(rows.length);
        for (const i of isDownwards ? places : places.reverse()) {
            // Nodes with the same middle change places every other time
            const nudge = round % 4 > 1 ? 1e-3 : 0;
            const middles = new Map(rows[i].map((node, j) => {
                const neighbours = isDownwards ? node.above : node.below;
                return [node, neighbours.length > 0 ? d3.mean(neighbours, ({ order }) => order)! + nudge * j : node.order];
            }));
            rows[i].sort((a, b) => middles.get(a)! - middles.get(b)!);
            setOrder(rows[i]);
        }
        swapNeighbours(rows, crossingsAround);
        const crossings = d3.sum(rows, crossingsBelow);
        if (crossings < fewest) {
            fewest = crossings;
            best = rows.map(row => [...row]);
        }
    }
    best.forEach(setOrder);
    return best;
}

/** Swaps two nodes next to each other wherever that gives fewer crossings. */
function swapNeighbours(rows: Node[][], crossingsAround: (row: number) => number) {
    for (let round = 0, isBetter = true; isBetter && round < 4; round++) {
        isBetter = false;
        rows.forEach((row, i) => {
            for (let j = 0; j + 1 < row.length; j++) {
                const before = crossingsAround(i);
                if (before === 0) {
                    break;
                }
                [row[j], row[j + 1]] = [row[j + 1], row[j]];
                setOrder(row);
                if (crossingsAround(i) < before) {
                    isBetter = true;
                } else {
                    [row[j], row[j + 1]] = [row[j + 1], row[j]];
                    setOrder(row);
                }
            }
        });
    }
}

const isBend = ({ step, substance }: Node) => !step && !substance;

/** The distance that the middles of two neighbours in a row need. */
const distance = (a: Node, b: Node) => (a.width + b.width) / 2 + GAP.x;

/** Moves every node as near as possible to its neighbours above and below, in the same order and without touching. */
function spreadRows(rows: Node[][], rounds: number) {
    rows.forEach(row => row.reduce((left, node) => {
        node.x = left + node.width / 2;
        return left + node.width + GAP.x;
    }, 0));
    // A long arrow is better straight than close to its box
    const weightOf = (a: Node, b: Node) => [1, 3, 8][Number(isBend(a)) + Number(isBend(b))];
    for (let round = 0; round < rounds; round++) {
        for (const row of round % 2 === 0 ? rows : [...rows].reverse()) {
            moveRow(row, row.map(node => {
                const neighbours = [...node.above, ...node.below];
                const weight = d3.sum(neighbours, neighbour => weightOf(node, neighbour));
                const wanted = d3.sum(neighbours, neighbour => neighbour.x * weightOf(node, neighbour)) / weight;
                return { wanted, weight };
            }));
        }
    }
}

/** Gives the nodes of a row the allowed places nearest to where they want to be. Nodes that push each other move together. */
function moveRow(row: Node[], wishes: { wanted: number, weight: number }[]) {
    const offsets = d3.cumsum(row, (node, i) => i === 0 ? 0 : distance(row[i - 1], node));
    const blocks: { sum: number, weight: number, size: number }[] = [];
    const placeOf = ({ sum, weight }: { sum: number, weight: number }) => sum / weight;
    wishes.forEach(({ wanted, weight }, i) => {
        let block = { sum: (wanted - offsets[i]) * weight, weight, size: 1 };
        while (blocks.length > 0 && placeOf(blocks.at(-1)!) > placeOf(block)) {
            const before = blocks.pop()!;
            block = { sum: before.sum + block.sum, weight: before.weight + block.weight, size: before.size + block.size };
        }
        blocks.push(block);
    });
    const places = blocks.flatMap(block => Array<number>(block.size).fill(placeOf(block)));
    row.forEach((node, i) => node.x = places[i] + offsets[i]);
}

/** Takes away small bends: two nodes that are nearly above each other come exactly above each other, if there is room. */
function straighten(rows: Node[][], wires: Wire[]) {
    const rowOf = new Map(rows.flatMap(row => row.map(node => [node, row])));
    const hasRoom = (node: Node, x: number) => {
        const row = rowOf.get(node)!;
        const left = row[node.order - 1], right = row[node.order + 1];
        return (!left || x - left.x >= distance(left, node) - 0.01) && (!right || right.x - x >= distance(node, right) - 0.01);
    };
    const isOnOneLine = ({ above, below }: Node) => above.length <= 1 && below.length <= 1;
    for (let round = 0; round < 3; round++) {
        for (const [upper, lower] of wires.flatMap(({ path }) => d3.pairs(path))) {
            const shift = Math.abs(upper.x - lower.x);
            if (shift < 0.01 || shift > 26) {
                continue;
            }
            if (isOnOneLine(lower) && hasRoom(lower, upper.x)) {
                lower.x = upper.x;
            } else if (isOnOneLine(upper) && hasRoom(upper, lower.x)) {
                upper.x = lower.x;
            } else if (shift < 9 && hasRoom(lower, upper.x)) {
                lower.x = upper.x;
            }
        }
    }
}

/** Puts the rows below each other, and gives the total height. */
function stackRows(rows: Node[][]): number {
    const bottom = rows.reduce((top, row) => {
        const height = d3.max(row, node => node.height)!;
        for (const node of row) {
            node.top = top;
            node.bottom = top + height;
            node.y = top + height / 2;
            if (isBend(node)) {
                node.height = height;
            }
        }
        return top + height + GAP.y;
    }, 0);
    return bottom - GAP.y;
}
