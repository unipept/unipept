import { describe, expect, it } from "vitest";
import type { EnzymeShare } from "@/logic/processors/study/EnzymeShares";
import { shownEnzyme, stepAnswer } from "./ShownEnzyme";

const result = (change: number, correctedPValue: number) => ({
    change, share: 0.1, pValue: correctedPValue / 2, correctedPValue, isClear: correctedPValue <= 0.05 && Math.abs(change) >= 0.6
});
const enzyme = (change?: ReturnType<typeof result>, ...inFamilies: ReturnType<typeof result>[]) => shownEnzyme({
    key: "EC:1.1.1.1", first: [], second: [], averages: change && change.change < 0 ? [0.2, 0.1] : [0.1, 0.2], peptides: 5,
    change, species: [], families: [], inFamilies: inFamilies.map((own, family) => ({ ...own, family }))
} as unknown as EnzymeShare);
const MORE = result(1, 0.01), LESS = result(-1, 0.01), UNSURE = result(-1, 0.2), SMALL = result(0.4, 0.01), SAME = result(0.1, 0.9);

describe("stepAnswer", () => {
    it.each([
        { shown: enzyme(MORE), answer: "Yes, there is clearly more" },
        { shown: enzyme(LESS, MORE), answer: "Yes, there is clearly less" },
        { shown: enzyme(UNSURE, LESS), answer: "Not in all microbes together, but clearly less within 1 family" },
        { shown: enzyme(SAME, MORE, LESS, LESS),
            answer: "Not in all microbes together, but clearly more within 1 family and less within 2 families" },
        { shown: enzyme(UNSURE), answer: "It seems less, but that can be chance" },
        { shown: enzyme(SMALL), answer: "Only a little more" },
        { shown: enzyme(SAME, SAME), answer: "Not clearly" },
        { shown: enzyme(), answer: "There is too little of it to test" }
    ])("says: $answer", ({ shown, answer }) => {
        expect(stepAnswer(shown, true)).toBe(answer);
    });

    it("cannot tell without a test", () => {
        expect(stepAnswer(enzyme(), false)).toBe("The groups are too small to test");
    });
});
