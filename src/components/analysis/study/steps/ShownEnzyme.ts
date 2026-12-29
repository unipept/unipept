import * as d3 from "d3";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import { OTHER_COLOR } from "@/components/analysis/study/taxonColors";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { ERROR_RATE, isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import type { EnzymeAmount } from "@/logic/processors/pathway/StepChoice";
import { isOpposite } from "@/logic/processors/study/ChangeWords";
import type { EnzymeShare } from "@/logic/processors/study/EnzymeShares";
import { changesFirst } from "@/logic/processors/study/StudyParts";
import { plural } from "@/logic/utils/Formatting";

export type Direction = "more" | "less";

/** An enzyme with all that a drawing needs. It is clear when it changes clearly in all microbes or within a family. */
export interface ShownEnzyme extends EnzymeShare, EnzymeAmount {
    /** Without the prefix, for example "2.4.1.1". */
    number: string;
    /** Where the clear changes go. That can be both ways, because families differ. */
    directions: Direction[];
    /** Where it seems to go when no change is clear: the difference is large, but it can be chance. */
    seems?: Direction;
    /** The families in which there is clearly more of it, or less. */
    more: NcbiId[];
    less: NcbiId[];
}

const directionOf = ({ change }: { change: number }): Direction => change > 0 ? "more" : "less";

export function shownEnzyme(enzyme: EnzymeShare): ShownEnzyme {
    const { change } = enzyme;
    const clear = enzyme.inFamilies.filter(({ isClear }) => isClear);
    const familiesOf = (direction: Direction) =>
        clear.filter(own => directionOf(own) === direction).map(({ family }) => family);
    const found = new Set([...clear, ...change?.isClear ? [change] : []].map(directionOf));
    const directions = (["more", "less"] as const).filter(direction => found.has(direction));
    return {
        ...enzyme,
        number: enzyme.key.replace("EC:", ""),
        amount: Math.max(...enzyme.averages),
        isClear: directions.length > 0,
        directions,
        seems: directions.length === 0 && change && isLargeChange(change.change) && !isOpposite(change.change, enzyme.averages)
            ? directionOf(change)
            : undefined,
        more: familiesOf("more"),
        less: familiesOf("less")
    };
}

/** The steps in the order of every list with changes. A change within a family comes after those of all microbes. */
export const stepsInOrder = (steps: ShownEnzyme[]): ShownEnzyme[] => changesFirst(d3.sort(steps, ({ amount }) => -amount));

/**
 * The families that make an enzyme, with the part of their own protein when it is known. Those that make clearly more or
 * less of it themselves come first.
 */
export function familiesOf({ families, inFamilies }: Pick<ShownEnzyme, "families" | "inFamilies">) {
    const own = new Map(inFamilies.map(result => [result.family, result]));
    const largestFirst = d3.sort(families, ({ averages }) => -Math.max(...averages))
        .map(made => ({ made, own: own.get(made.microbe) }));
    return changesFirst(largestFirst.map(row => ({ ...row, averages: row.own?.averages ?? row.made.averages, change: row.own })));
}

/**
 * Whether a step changes, in a few words. A change within a family can be clear when that of all microbes is not.
 *
 * @param canTest whether the groups are large enough for a test
 */
export function stepAnswer(
    { change, directions, seems, more, less, averages }: ShownEnzyme, canTest: boolean
): string {
    if (change?.isClear) {
        return `Yes, there is clearly ${directionOf(change)}`;
    }
    if (directions.length > 0) {
        const within = [[more, "more"], [less, "less"]] as const;
        return `Not in all microbes together, but clearly ${within.filter(([families]) => families.length > 0)
            .map(([families, word]) => `${word} within ${plural(families.length, "family", "families")}`).join(" and ")}`;
    }
    if (!change) {
        return canTest ? "There is too little of it to test" : "The groups are too small to test";
    }
    if (isOpposite(change.change, averages)) {
        return "Not clearly: the samples do not agree";
    }
    if (seems) {
        return `It ${seemsText({ change, seems })}`;
    }
    return change.correctedPValue <= ERROR_RATE ? `Only a little ${directionOf(change)}` : "Not clearly";
}

/** Where a step seems to go, and why that is not clear. */
export const seemsText = ({ change, seems }: Pick<ShownEnzyme, "change" | "seems">): string =>
    `seems ${seems}, but ${change!.correctedPValue <= ERROR_RATE ? "the average hardly shows it" : "that can be chance"}`;

/** A part of a bar, as a share of the protein of all microbes. */
export interface BarPart {
    color: string;
    share: number;
}

/** What is left of a bar can come from rounding, or be too small to see. */
export const isVisible = (rest: number, whole: number): boolean => rest > 0.004 * whole;

/**
 * A bar for each group, with the parts that the species or families make. Those without a colour, and what comes from
 * unknown ones, are one grey part at the end.
 *
 * @param colors the ones with a colour of their own, in the order of the bar
 */
export function barsOf(
    { averages, species, families }: EnzymeShare, kind: MicrobeKind, colors: Map<NcbiId, string>
): [BarPart[], BarPart[]] {
    const makers = new Map((kind === "species" ? species : families).map(maker => [maker.microbe, maker.averages]));
    const barOf = (group: 0 | 1): BarPart[] => {
        const parts = [...colors].flatMap(([microbe, color]) => {
            const share = makers.get(microbe)?.[group] ?? 0;
            return share > 0 ? [{ color, share }] : [];
        });
        const rest = averages[group] - d3.sum(parts, ({ share }) => share);
        return isVisible(rest, averages[group]) ? [...parts, { color: OTHER_COLOR, share: rest }] : parts;
    };
    return [barOf(0), barOf(1)];
}
