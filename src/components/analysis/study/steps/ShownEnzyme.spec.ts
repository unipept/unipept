import { describe, expect, it } from "vitest";
import type { EnzymeShare } from "@/logic/processors/study/EnzymeShares";
import type { ShownEnzyme } from "./ShownEnzyme";
import { familiesOf, shownEnzyme, stepAnswer, stepsInOrder } from "./ShownEnzyme";

const result = (change: number, correctedPValue: number) => ({
    change, share: 0.1, pValue: correctedPValue / 2, correctedPValue, isConfirmed: true,
    isClear: correctedPValue <= 0.05 && Math.abs(change) >= 0.6
});
const enzyme = (change?: ReturnType<typeof result>, ...inFamilies: ReturnType<typeof result>[]) => shownEnzyme({
    key: "EC:1.1.1.1", first: [], second: [], averages: change && change.change < 0 ? [0.2, 0.1] : [0.1, 0.2], peptides: 5,
    change, species: [], families: [], inFamilies: inFamilies.map((own, family) => ({ ...own, family }))
} as unknown as EnzymeShare);
const MORE = result(1, 0.01), LESS = result(-1, 0.01), UNSURE = result(-1, 0.2), SMALL = result(0.4, 0.01), SAME = result(0.1, 0.9);

/** The averages do not follow the typical sample. */
const withAverages = (change: ReturnType<typeof result>, ...averages: [number, number]) =>
    shownEnzyme({ ...enzyme(change), averages, change });

describe("shownEnzyme", () => {
    it("does not say where an enzyme seems to go when the averages go the other way", () => {
        expect(withAverages(UNSURE, 0.2, 0.1).seems).toBe("less");
        expect(withAverages(UNSURE, 0.1, 0.2).seems).toBeUndefined();
    });
});

describe("stepsInOrder", () => {
    it("starts with the largest clear change of all microbes, then within a family, and then the largest step", () => {
        const step = (number: string, averages: [number, number], ...changes: Parameters<typeof enzyme>) =>
            ({ ...enzyme(...changes), number, averages, amount: Math.max(...averages) });

        expect(stepsInOrder([
            step("small", [0.1, 0.1], SAME), step("large", [0.6, 0.6], SAME), step("family", [0.2, 0.2], SAME, MORE),
            step("clear", [0.3, 0.4], MORE), step("largest change", [0.1, 0.3], MORE)
        ]).map(({ number }) => number)).toEqual(["largest change", "clear", "large", "family", "small"]);
    });
});

describe("familiesOf", () => {
    it("starts with the families that change clearly themselves, and then the largest ones", () => {
        const made = (microbe: number, share: number) => ({ microbe, averages: [share, share] as [number, number] });
        const own = (family: number, change: typeof MORE, ...averages: [number, number]) =>
            ({ ...change, family, averages }) as unknown as ShownEnzyme["inFamilies"][number];

        const rows = familiesOf({
            families: [made(1, 0.1), made(2, 0.5), made(3, 0.2), made(4, 0.3)],
            inFamilies: [own(1, MORE, 0.1, 0.4), own(3, MORE, 0.1, 0.8), own(4, UNSURE, 0.9, 0.1)]
        });

        expect(rows.map(({ made: { microbe }, own }) => [microbe, own?.averages])).toEqual([
            [3, [0.1, 0.8]], [1, [0.1, 0.4]], [2, undefined], [4, [0.9, 0.1]]
        ]);
    });
});

describe("stepAnswer", () => {
    it.each([
        { shown: enzyme(MORE), answer: "Yes, there is clearly more" },
        { shown: enzyme(LESS, MORE), answer: "Yes, there is clearly less" },
        { shown: enzyme(UNSURE, LESS), answer: "Not in all microbes together, but clearly less within 1 family" },
        { shown: enzyme(SAME, MORE, LESS, LESS),
            answer: "Not in all microbes together, but clearly more within 1 family and less within 2 families" },
        { shown: enzyme(UNSURE), answer: "It seems less, but that can be chance" },
        { shown: enzyme(SMALL), answer: "Only a little more" },
        { shown: withAverages(UNSURE, 0.1, 0.2), answer: "Not clearly: the samples do not agree" },
        { shown: withAverages({ ...MORE, isClear: false }, 0.1, 0.12), answer: "It seems more, but the average hardly shows it" },
        { shown: enzyme(SAME, SAME), answer: "Not clearly" },
        { shown: enzyme(), answer: "There is too little of it to test" }
    ])("says: $answer", ({ shown, answer }) => {
        expect(stepAnswer(shown, true)).toBe(answer);
    });

    it("cannot tell without a test", () => {
        expect(stepAnswer(enzyme(), false)).toBe("The groups are too small to test");
    });
});
