import * as d3 from "d3";
import { plural } from "@/logic/utils/Formatting";
import type { Contribution, PathwayReason, Reason } from "./PathwayReasons";

/** A microbe is only named when it adds at least this share of the change. */
const MIN_NAMED_SHARE = 0.1;
/** Different microbes came and went, when the smaller one of the gains and losses is at least this share of the other. */
const MIN_EXCHANGE = 0.25;

/** The answer to why a pathway changes, in a few words. */
export function reasonText({ reason, averages, contributions }: PathwayReason): string {
    const isMore = averages[1] > averages[0];
    switch (reason) {
        case "making":
            return `The same microbes make ${isMore ? "more" : "less"} of it`;
        case "number": {
            const gains = d3.sum(contributions, ({ number }) => Math.max(0, number));
            const losses = d3.sum(contributions, ({ number }) => Math.max(0, -number));
            return Math.min(gains, losses) > MIN_EXCHANGE * Math.max(gains, losses)
                ? "Other microbes are there"
                : `${isMore ? "More" : "Fewer"} of the microbes that do this`;
        }
        case "both":
            return "Both at once";
        default:
            return "We cannot tell which is larger";
    }
}

/** For each reason the microbe that adds most to the change, unless that is very little. */
export function mainMicrobes({ averages, contributions }: PathwayReason): Partial<Record<Reason, Contribution>> {
    const change = averages[1] - averages[0];
    const largest = (reason: Reason) => {
        const one = d3.greatest(contributions, part => part[reason] / change);
        return one && one[reason] / change >= MIN_NAMED_SHARE ? one : undefined;
    };
    return { number: largest("number"), making: largest("making") };
}

/** How often each reason is the larger one, for example "In 4 of them, the same microbes make more or less." */
export function reasonsSummary(reasons: Pick<PathwayReason, "reason">[]): string {
    const all = reasons.length;
    const counts = [
        { reason: "making", text: "the same microbes make more or less" },
        { reason: "number", text: "there are more or fewer of the microbes" },
        { reason: "both", text: "it is both at once" },
        { reason: undefined, text: "we cannot tell which reason is larger" }
    ].map(({ reason, text }) => ({ text, count: reasons.filter(one => one.reason === reason).length }))
        .filter(({ count }) => count > 0);
    const where = (count: number, place: number) => {
        if (count === all) {
            return all === 1 ? "There" : "In all of them";
        }
        if (place === 0) {
            return `In ${count} of them`;
        }
        return place === counts.length - 1 ? `In the other ${count === 1 ? "one" : count}` : `In ${count}`;
    };
    return [
        `${plural(all, "pathway changes", "pathways change")} clearly.`,
        ...counts.map(({ text, count }, place) => `${where(count, place)}, ${text}.`)
    ].join(" ");
}
