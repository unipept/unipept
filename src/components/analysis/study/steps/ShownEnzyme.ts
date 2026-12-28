import * as d3 from "d3";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import { OTHER_COLOR } from "@/components/analysis/study/taxonColors";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { EnzymeAmount } from "@/logic/processors/pathway/StepChoice";
import type { EnzymeShare } from "@/logic/processors/study/EnzymeShares";

/** An enzyme with all that a drawing needs. A step is clear when it changes clearly within a family. */
export interface ShownEnzyme extends EnzymeShare, EnzymeAmount {
    /** Without the prefix, for example "2.4.1.1". */
    number: string;
    /** The families in which there is clearly more of it, or less. */
    more: NcbiId[];
    less: NcbiId[];
}

export function shownEnzyme(enzyme: EnzymeShare): ShownEnzyme {
    const clear = enzyme.inFamilies.filter(({ isClear }) => isClear);
    const familiesOf = (isMore: boolean) =>
        clear.filter(({ change }) => change > 0 === isMore).map(({ family }) => family);
    return {
        ...enzyme,
        number: enzyme.key.replace("EC:", ""),
        amount: Math.max(...enzyme.averages),
        isClear: clear.length > 0,
        more: familiesOf(true),
        less: familiesOf(false)
    };
}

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
