import * as d3 from "d3";
import type { ReasonPart } from "@/components/analysis/study/why/ShownReason";
import type { Reason } from "@/logic/processors/study/PathwayReasons";

/** The bars of a pathway, one for each reason. */
export const LANES: { reason: Reason, title: string }[] = [
    { reason: "number", title: "how many there are" },
    { reason: "making", title: "what each makes" }
];

/** The smallest part that is drawn, as a percentage of the longest side. */
const MIN_WIDTH = 0.5;

/** The scale of the bars of one pathway: gives a part of the change as a percentage of the longest side. */
export function widthScale(parts: ReasonPart[]): (part: number) => number {
    const longest = d3.max(LANES.flatMap(({ reason }) =>
        [1, -1].map(direction => d3.sum(parts, part => Math.max(0, direction * part[reason])))));
    return part => 100 * part / (longest || 1);
}

/** Whether a part is large enough to be drawn, given its width on either side. */
export const isDrawn = (width: number): boolean => Math.abs(width) >= MIN_WIDTH;
