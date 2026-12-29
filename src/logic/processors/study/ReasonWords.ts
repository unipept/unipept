import * as d3 from "d3";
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
            return `Each makes ${isMore ? "more" : "less"}`;
        case "number": {
            const gains = d3.sum(contributions, ({ number }) => Math.max(0, number));
            const losses = d3.sum(contributions, ({ number }) => Math.max(0, -number));
            return Math.min(gains, losses) > MIN_EXCHANGE * Math.max(gains, losses)
                ? "Other microbes"
                : `${isMore ? "More" : "Fewer"} microbes`;
        }
        case "both":
            return "Both at once";
        default:
            return "We cannot tell";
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

/** The reasons, with what they mean. Without a reason, we do not know which one is larger. */
const REASONS: { reason: PathwayReason["reason"], title: string }[] = [
    { reason: "making", title: "The same microbes make more or less" },
    { reason: "number", title: "More or fewer of the microbes" },
    { reason: "both", title: "Both at once" },
    { reason: undefined, title: "We cannot tell" }
];

/** For every reason the number of pathways that change because of it, and how many of these go up. */
export const reasonCounts = (reasons: Pick<PathwayReason, "reason" | "change">[]) =>
    REASONS.map(({ reason, title }) => {
        const changes = reasons.filter(one => one.reason === reason);
        return { title, all: changes.length, more: changes.filter(({ change }) => change > 0).length };
    });
