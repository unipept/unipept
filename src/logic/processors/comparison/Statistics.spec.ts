import { describe, expect, it } from "vitest";
import { highestAcceptedPValue, median, welchTest } from "./Statistics";

describe("welchTest", () => {
    // The expected p-values are the area under the curve of the t-distribution, added up in small steps
    it.each([
        { first: [0, 2], second: [3, 5], change: 3, pValue: 0.167949706 },
        { first: [0, 2], second: [0.02, 2.02], change: 0.02, pValue: 0.9900005 },
        { first: [1, 2, 3], second: [4, 5, 6], change: 3, pValue: 0.021311641 },
        { first: [1, 4, 2.5, 3], second: [2, 9, 6], change: 3.041666667, pValue: 0.268867159 },
        { first: [1, 2, 3, 4, 5, 6, 7, 8], second: [2, 4, 3, 5, 4, 6, 5, 40], change: 4.125, pValue: 0.396320131 }
    ])("gives $pValue for $first and $second", ({ first, second, change, pValue }) => {
        const result = welchTest(first, second);
        expect(result.change).toBeCloseTo(change, 8);
        expect(result.pValue).toBeCloseTo(pValue, 8);
    });

    it("is exact for a very small p-value", () => {
        const { pValue } = welchTest([1, 2, 3, 4, 5, 6, 7, 8], [21, 22, 23, 24, 25, 26, 27, 28]);
        expect(pValue / 1.6458254017e-10).toBeCloseTo(1, 8);
    });

    it("gives the opposite change with the same p-value when the groups are swapped", () => {
        const result = welchTest([1, 4, 2.5, 3], [2, 9, 6]);
        const swapped = welchTest([2, 9, 6], [1, 4, 2.5, 3]);
        expect(swapped.change).toBeCloseTo(-result.change, 12);
        expect(swapped.pValue).toBeCloseTo(result.pValue, 12);
    });

    it("is certain about groups in which all values are the same", () => {
        expect(welchTest([2, 2], [2, 2])).toEqual({ change: 0, pValue: 1 });
        expect(welchTest([2, 2], [3, 3])).toEqual({ change: 1, pValue: 0 });
    });
});

describe("highestAcceptedPValue", () => {
    it("allows a higher p-value when more of them are low", () => {
        expect(highestAcceptedPValue([0.9, 0.04], 0.05)).toBe(-1);
        expect(highestAcceptedPValue([0.9, 0.01], 0.05)).toBe(0.01);
        // 0.04 is too high for one of two, but 0.045 is low enough for two of two
        expect(highestAcceptedPValue([0.045, 0.04], 0.05)).toBe(0.045);
    });

    it("accepts nothing when there are no p-values", () => {
        expect(highestAcceptedPValue([], 0.05)).toBe(-1);
    });
});

describe("median", () => {
    it("gives the middle value, or the average of the two in the middle", () => {
        expect(median([10, 9, 1])).toBe(9);
        expect(median([10, 9, 1, 2])).toBe(5.5);
    });
});
