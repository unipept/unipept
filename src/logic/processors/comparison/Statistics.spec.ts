import { describe, expect, it } from "vitest";
import { correctedPValues, median, welchTest } from "./Statistics";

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

    // Also from the area under the curve
    it.each([
        { second: [4, 6, 5.5], pValue: 0.03383295 }, { second: [2.2, 2.6, 3], pValue: 0.76118346 }
    ])("asks whether the difference with $second is more than 1", ({ second, pValue }) => {
        expect(welchTest([1, 2, 3], second, 1).pValue).toBeCloseTo(pValue, 7);
        expect(welchTest(second, [1, 2, 3], 1).pValue).toBeCloseTo(pValue, 7);
    });

    it("is certain about groups in which all values are the same", () => {
        expect(welchTest([2, 2], [2, 2])).toEqual({ change: 0, pValue: 1 });
        expect(welchTest([2, 2], [3, 3])).toEqual({ change: 1, pValue: 0 });
        expect(welchTest([2, 2], [3, 3], 1).pValue).toBe(1);
        expect(welchTest([2, 2], [3, 3], 0.9).pValue).toBe(0);
    });
});

describe("correctedPValues", () => {
    it("corrects a p-value for the number of tests, less when more of them are low", () => {
        expect(correctedPValues([0.9, 0.04])).toEqual([0.9, 0.08]);
        // Not 0.08: it cannot be less certain than the test with the higher p-value
        expect(correctedPValues([0.045, 0.04])).toEqual([0.045, 0.045]);
    });

    it("keeps the order of the tests", () => {
        const corrected = correctedPValues([0.5, 0.001, 1, 0.02]);

        expect(corrected.map(pValue => pValue.toFixed(4))).toEqual(["0.6667", "0.0040", "1.0000", "0.0400"]);
    });

    it("has nothing to correct without tests", () => {
        expect(correctedPValues([])).toEqual([]);
    });
});

describe("median", () => {
    it("gives the middle value, or the average of the two in the middle", () => {
        expect(median([10, 9, 1])).toBe(9);
        expect(median([10, 9, 1, 2])).toBe(5.5);
    });
});
