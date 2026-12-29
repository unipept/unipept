import * as d3 from "d3";
import { describe, expect, it } from "vitest";
import { groupsTest } from "./GroupsTest";
import { welchTest } from "./Statistics";

/** The distances between places on a line. */
const onLine = (...places: number[]) => places.map(a => places.map(b => Math.abs(a - b)));
/** The distances between places on a map. */
const onMap = (places: [number, number][]) => places.map(([a, b]) => places.map(([c, d]) => Math.hypot(a - c, b - d)));

describe("groupsTest", () => {
    it("gives the part of the differences that is between the groups", () => {
        // The squares of the distances to the middle are 4 within the groups, and 4 + 6 * 25 for all together
        expect(groupsTest(onLine(0, 1, 2, 10, 11, 12), 3).explained).toBeCloseTo(150 / 154, 10);
        expect(groupsTest(onLine(1, 1, 1, 5, 5, 5), 3)).toMatchObject({ explained: 1, pValue: 0 });
        expect(groupsTest(onLine(1, 5, 3, 1, 5, 3), 3)).toMatchObject({ explained: 0 });
        expect(groupsTest(onLine(1, 1, 1, 1, 1, 1), 3)).toMatchObject({ explained: 0, pValue: 1 });
    });

    it("calculates the p-value of two groups of three, which are the same as a t-test on a line", () => {
        // With equal spreads, the test of Welch is the one of Student
        const first = [1, 2, 3.5];
        [[4, 5, 6.5], [2, 3, 4.5], [1.2, 2.2, 3.7]].forEach(second => {
            const { pValue, ways, tried } = groupsTest(onLine(...first, ...second), 3);
            expect(pValue).toBeCloseTo(welchTest(first, second).pValue, 8);
            expect([ways, tried]).toEqual([10, 0]);
        });
    });

    it("calculates it in more directions too", () => {
        // From 400 000 random draws of the same distribution, with a standard error of 0.0004
        const places: [number, number][] = [[0, 0], [1, 2], [2, 0.5], [2.5, 2], [3, 0], [4, 1.5]];
        expect(groupsTest(onMap(places), 3).pValue).toBeCloseTo(0.0683, 2);
        expect(groupsTest(onMap(places.map(([x, y]) => [100 * x, 100 * y])), 3).pValue)
            .toBeCloseTo(groupsTest(onMap(places), 3).pValue, 10);
    });

    it("counts in how many ways the groups explain as much, with four samples or more", () => {
        // Only the real way, of 35
        expect(groupsTest(onLine(0, 1, 2, 3, 10, 11, 12, 13), 4)).toMatchObject({ pValue: 1 / 35, ways: 35, tried: 35 });
        // Also when both samples in the middle change groups
        expect(groupsTest(onLine(0, 1, 2, 5, 5, 8, 9, 10), 4).pValue).toBe(2 / 35);
        // Groups of different sizes have twice as many ways
        expect(groupsTest(onLine(0, 1, 2, 10, 11, 12, 13), 3)).toMatchObject({ pValue: 1 / 35, ways: 35 });
        expect(groupsTest(onLine(0, 1, 2, 10, 11, 12, 13, 14), 3)).toMatchObject({ pValue: 1 / 56, ways: 56 });
    });

    it("seldom finds a difference by chance, also when the smaller group varies more", () => {
        const normal = d3.randomNormal.source(d3.randomLcg(0.3))();
        const samples = (count: number, spread: number) =>
            d3.range(count).map((): [number, number] => [spread * normal(), spread * normal()]);
        const found = d3.range(300)
            .filter(() => groupsTest(onMap([...samples(4, 3), ...samples(8, 1)]), 4).pValue <= 0.05);

        // It would be about 90 with one spread for all samples
        expect(found.length).toBeLessThan(40);
    });

    it("tries random ways when there are too many, with the same result every time", () => {
        const apart = onLine(...d3.range(12), ...d3.range(20, 32));
        expect(groupsTest(apart, 12)).toMatchObject({ pValue: 1 / 10000, ways: 1352078, tried: 9999 });

        const mixed = onLine(...d3.range(0, 20, 2), ...d3.range(3, 23, 2));
        const { pValue } = groupsTest(mixed, 10);
        // The test of Student asks the same
        expect(Math.abs(pValue - welchTest(d3.range(0, 20, 2), d3.range(3, 23, 2)).pValue)).toBeLessThan(0.02);
        expect(groupsTest(mixed, 10).pValue).toBe(pValue);
    });
});
