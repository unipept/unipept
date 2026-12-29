import * as d3 from "d3";
import type { PathwayGraph, PathwayStep } from "./PathwayGraph";

export interface EnzymeAmount {
    amount: number;
    /** Whether it changes clearly. Such an enzyme is drawn before all others. */
    isClear: boolean;
}

/** A step in a drawing, with the one enzyme that does it. */
export interface StepBox extends Omit<PathwayStep, "enzymes">, EnzymeAmount {
    /** The place of the step in the list of the pathway. */
    index: number;
    /** Not there when KEGG gives no complete number. */
    enzyme?: string;
    /** The other enzymes that can do a step that was not seen. */
    others?: string[];
    /** A step that was not seen is only there to connect two parts of the drawing. */
    isSeen: boolean;
}

/** The number of steps that were not seen in one drawing. */
const MAX_CONNECTIONS = 4;
/** A step that touches the drawing comes before one that is up to three times larger. */
const TOUCHING_WEIGHT = 3;

/** A box for every enzyme that is seen, at every place where KEGG has it. */
export const seenSteps = ({ steps }: PathwayGraph, amounts: Map<string, EnzymeAmount>): StepBox[] =>
    steps.flatMap(({ enzymes, ...step }, index) => enzymes.flatMap(enzyme => {
        const own = amounts.get(enzyme);
        return own && own.amount > 0 ? [{ ...step, ...own, index, enzyme, isSeen: true }] : [];
    }));

export const substancesOf = ({ substrates, products }: Pick<PathwayStep, "substrates" | "products">): number[] =>
    [...substrates, ...products];

/** The number of steps of other enzymes that share a substance with a step. */
function countLinks(step: StepBox, others: StepBox[]): number {
    const own = new Set(substancesOf(step));
    return others.filter(other =>
        other.enzyme !== step.enzyme && substancesOf(other).some(substance => own.has(substance))).length;
}

/** The steps that each enzyme fits. */
export type StepsPerEnzyme = Map<string | undefined, StepBox[]>;

/**
 * One step for every enzyme, in the order in which they matter: first what changes clearly, then what there is most of.
 * An enzyme that touches what is already there comes a bit earlier.
 */
export function stepsByImportance(perEnzyme: StepsPerEnzyme): StepBox[] {
    const all = [...perEnzyme.values()].flat();
    const linksToAll = new Map(all.map(step => [step, countLinks(step, all)]));
    const left = new Set(perEnzyme.values());
    const chosen: StepBox[] = [];
    while (left.size > 0) {
        const hasClear = [...left].some(([{ isClear }]) => isClear);
        const candidates = [...left].filter(([{ isClear }]) => isClear || !hasClear).map(places => {
            const linksToChosen = new Map(places.map(step => [step, countLinks(step, chosen)]));
            const best = d3.greatest(places, (a, b) => d3.ascending(linksToChosen.get(a)!, linksToChosen.get(b)!)
                || d3.ascending(linksToAll.get(a)!, linksToAll.get(b)!))!;
            return { places, best, weight: best.amount * (linksToChosen.get(best)! > 0 ? TOUCHING_WEIGHT : 1) };
        });
        const { places, best } = d3.least(candidates, (a, b) =>
            d3.descending(a.weight, b.weight) || d3.ascending(a.best.index, b.best.index))!;
        chosen.push(best);
        left.delete(places);
    }
    return chosen;
}

/** Moves every enzyme to the step where it touches most of the others. */
export function withBestPlaces(steps: StepBox[], perEnzyme: StepsPerEnzyme): StepBox[] {
    const moved = [...steps];
    // Each move can make another one better
    for (let round = 0, isMoved = true; isMoved && round < 4; round++) {
        isMoved = false;
        steps.forEach(({ enzyme }, i) => {
            for (const place of perEnzyme.get(enzyme)!) {
                if (countLinks(place, moved) > countLinks(moved[i], moved)) {
                    moved[i] = place;
                    isMoved = true;
                }
            }
        });
    }
    return moved;
}

/** Tells for every substance to which connected part of the steps it belongs. */
function partFinder(steps: StepBox[]): (substance: number) => number {
    const parents = new Map<number, number>();
    const partOf = (substance: number): number => {
        const parent = parents.get(substance) ?? substance;
        return parent === substance ? substance : partOf(parent);
    };
    steps.forEach(step => {
        const [first, ...others] = substancesOf(step);
        others.forEach(other => parents.set(partOf(other), partOf(first)));
    });
    return partOf;
}

/** The steps in groups that are connected by their substances. */
export function connectedParts(steps: StepBox[]): StepBox[][] {
    const partOf = partFinder(steps);
    return [...d3.group(steps, ({ substrates: [first] }) => partOf(first)).values()];
}

/**
 * The steps that were not seen, but that connect two parts of the drawing. Those with an EC number come first: the others
 * can never be seen.
 */
export function connectingSteps(
    { steps }: PathwayGraph, amounts: Map<string, EnzymeAmount>, drawn: StepBox[]
): StepBox[] {
    const unseen = steps.map((step, index) => ({ ...step, index }))
        .filter(({ enzymes }) => !enzymes.some(enzyme => (amounts.get(enzyme)?.amount ?? 0) > 0));
    const candidates = d3.sort(unseen, ({ enzymes }) => enzymes.length === 0);
    const added: StepBox[] = [];
    while (added.length < MAX_CONNECTIONS) {
        const all = [...drawn, ...added];
        const partOf = partFinder(all);
        const isDrawn = new Set(all.flatMap(substancesOf));
        const connecting = candidates
            .map(({ enzymes: [enzyme, ...others], ...step }): StepBox => ({
                ...step,
                enzyme,
                others,
                substrates: step.substrates.filter(substance => isDrawn.has(substance)),
                products: step.products.filter(substance => isDrawn.has(substance)),
                amount: 0,
                isClear: false,
                isSeen: false
            }))
            .find(step => step.substrates.length > 0 && step.products.length > 0
                && new Set(substancesOf(step).map(partOf)).size > 1);
        if (!connecting) {
            break;
        }
        added.push(connecting);
    }
    return added;
}
