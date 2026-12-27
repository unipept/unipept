import { describe, expect, it } from "vitest";
import type { Contribution, PathwayReason } from "./PathwayReasons";
import { mainMicrobes, reasonsSummary, reasonText } from "./ReasonWords";

/** A pathway that goes from 10% to 20%, or the other way around. Every contribution is [number, making]. */
const pathway = (reason: PathwayReason["reason"], contributions: [number, number][], isMore = true): PathwayReason => ({
    key: "KEGG:map1", share: 0.2, change: isMore ? 1 : -1, pValue: 0.001, correctedPValue: 0.001, isClear: true,
    first: [], second: [], averages: isMore ? [0.1, 0.2] : [0.2, 0.1], samePeptides: [], unknown: 0,
    contributions: contributions.map(([number, making], i): Contribution => ({ species: i + 1, family: 0, number, making })),
    reason, reasonPValue: 0.001, correctedReasonPValue: 0.001
});

describe("reasonText", () => {
    it.each([
        { reason: pathway("making", [[0, 0.1]]), text: "The same microbes make more of it" },
        { reason: pathway("making", [[0, -0.1]], false), text: "The same microbes make less of it" },
        { reason: pathway("number", [[0.11, 0], [-0.01, 0]]), text: "More of the microbes that do this" },
        { reason: pathway("number", [[-0.11, 0], [0.01, 0]], false), text: "Fewer of the microbes that do this" },
        { reason: pathway("number", [[0.15, 0], [-0.05, 0]]), text: "Other microbes are there" },
        { reason: pathway("both", [[0.05, 0.05]]), text: "Both at once" },
        { reason: pathway(undefined, [[0.05, 0.05]]), text: "We cannot tell which is larger" }
    ])("gives '$text'", ({ reason, text }) => {
        expect(reasonText(reason)).toBe(text);
    });
});

describe("mainMicrobes", () => {
    const main = (...input: Parameters<typeof pathway>) => {
        const { number, making } = mainMicrobes(pathway(...input));
        return [number?.species, making?.species];
    };

    it("finds the microbe that adds most, in the direction of the change", () => {
        expect(main("both", [[0.02, 0.05], [0.06, -0.09]])).toEqual([2, 1]);
        expect(main("both", [[0.02, 0.05], [-0.06, -0.09]], false)).toEqual([2, 2]);
    });

    it("leaves out a microbe that adds less than a tenth", () => {
        expect(main("number", [[0.092, 0.009]])).toEqual([1, undefined]);
        expect(main("number", [])).toEqual([undefined, undefined]);
    });
});

describe("reasonsSummary", () => {
    const summary = (...reasons: PathwayReason["reason"][]) => reasonsSummary(reasons.map(reason => ({ reason })));

    it.each([
        { reasons: ["making"] as const, text: "1 pathway changes clearly. There, the same microbes make more or less." },
        {
            reasons: [undefined, undefined],
            text: "2 pathways change clearly. In all of them, we cannot tell which reason is larger."
        },
        {
            reasons: ["number", "making", "making", undefined] as const,
            text: "4 pathways change clearly. In 2 of them, the same microbes make more or less. "
                + "In 1, there are more or fewer of the microbes. In the other one, we cannot tell which reason is larger."
        },
        {
            reasons: ["number", "both", "both"] as const,
            text: "3 pathways change clearly. In 1 of them, there are more or fewer of the microbes. "
                + "In the other 2, it is both at once."
        }
    ])("gives '$text'", ({ reasons, text }) => {
        expect(summary(...reasons)).toBe(text);
    });
});
