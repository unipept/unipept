import * as d3 from "d3";
import { describe, expect, it } from "vitest";
import GroupComparison from "./GroupComparison";
import type { FamilyPeptide } from "./GroupComparison";

describe("GroupComparison", () => {
    it("refuses a group with one sample, a sample that is used twice, and a sample without an amount", () => {
        expect(() => new GroupComparison([9, 9, 9], [0], [1, 2])).toThrow("at least two samples");
        expect(() => new GroupComparison([9, 9, 9], [0, 1], [2])).toThrow("at least two samples");
        expect(() => new GroupComparison([9, 9, 9], [0, 1], [1, 2])).toThrow("only once");
        expect(() => new GroupComparison([9, 9, 9, 0], [0, 1], [2, 3])).toThrow("needs an amount");
    });
});

describe("GroupComparison.changes", () => {
    const comparison = new GroupComparison(Array(6).fill(1000), [0, 1, 2], [3, 4, 5]);

    it("finds what there is clearly more or less of, the most certain change first", () => {
        const changes = comparison.changes([
            ["small", [100, 101, 99, 130, 131, 129]],
            ["uncertain", [5, 60, 10, 90, 20, 100]],
            ["more", [20, 21, 19, 80, 82, 79]],
            ["less", [160, 161, 162, 40, 40, 40]]
        ]);
        expect(changes.map(({ key, isClear }) => [key, isClear])).toEqual([
            ["small", false], ["less", true], ["more", true], ["uncertain", false]
        ]);
        // Four times less and more
        expect(changes[1].change).toBeCloseTo(-2, 1);
        expect(changes[2].change).toBeCloseTo(2, 1);
    });

    it("calls a change clear from 1.5 times on", () => {
        const clear = (row: number[]) => comparison.changes([["row", row]])[0].isClear;
        expect(clear([300, 300.5, 301, 452.5, 452, 453])).toBe(true);
        expect(clear([300, 300.5, 301, 447.5, 447, 448])).toBe(false);
    });

    it.each([
        { row: [20, 30, 25, 40, 80, 45], pValue: 0.052, isClear: false },
        { row: [20, 30, 25, 41, 80, 45], pValue: 0.048, isClear: true }
    ])("calls a change clear with a p-value up to 0.05: $pValue", ({ row, pValue, isClear }) => {
        const [change] = comparison.changes([["row", row]]);
        expect(change.pValue).toBeCloseTo(pValue, 3);
        expect(change.change).toBeGreaterThan(1);
        expect(change.isClear).toBe(isClear);
    });

    it("needs an average share that changes at least half as much", () => {
        // Nine samples of the first group have less than the second group, and the tenth decides the average
        const compareWith = (largest: number) => new GroupComparison(
            Array(20).fill(10_000), d3.range(10), d3.range(10, 20)
        ).changes([["row", [20, 21, 19, 22, 20, 18, 21, 20, 19, largest, 60, 61, 59, 62, 58, 60, 61, 59, 60, 60]]])[0];

        expect(compareWith(150).isClear).toBe(true);
        for (const largest of [250, 450]) {
            const change = compareWith(largest);
            expect(change.change).toBeGreaterThan(1);
            expect(change.correctedPValue).toBeLessThan(0.05);
            expect(change.isClear).toBe(false);
        }
    });

    it("adds half a spectrum to every amount, in a sample of average size", () => {
        // 0 and 0.01 of a sample, with an average size of 2500
        const [change] = new GroupComparison([1000, 1000, 4000, 4000], [0, 1], [2, 3])
            .changes([["new", [0, 0, 40, 40]]]);
        expect(change.change).toBeCloseTo(Math.log2(25.5 / 0.5), 12);
    });

    it("needs a lower p-value when there is more to compare", () => {
        const row: [string, number[]] = ["more", [20, 30, 25, 50, 80, 45]];
        const uncertain = Array.from({ length: 9 }, (_, i): [string, number[]] => [`${i}`, [50, 60, 70, 70, 60, 50]]);
        expect(comparison.changes([row])[0]).toMatchObject({ key: "more", isClear: true });
        expect(comparison.changes([row, ...uncertain])[0]).toMatchObject({ key: "more", isClear: false });
    });

    it("leaves out what is rare in both groups", () => {
        const changes = comparison.changes([["rare", [4, 5, 5, 0, 0, 0]], ["enough", [0, 0, 0, 5, 5, 5]]]);
        expect(changes.map(change => change.key)).toEqual(["enough"]);
    });

    it("compares the shares of the samples, not the amounts", () => {
        const [change] = new GroupComparison([1000, 1000, 4000, 4000], [0, 1], [2, 3])
            .changes([["same", [50, 52, 200, 208]]]);
        expect(change.change).toBeCloseTo(0, 12);
        expect(change.share).toBeCloseTo(0.051, 12);
    });

    it("gives the share in the group that has the most", () => {
        const [change] = comparison.changes([["more", [20, 21, 19, 80, 81, 79]]]);
        expect(change.share).toBeCloseTo(0.08, 12);
    });

    it("compares only the samples of the groups", () => {
        const [change] = new GroupComparison([0, 1000, 1000, 1000, 1000], [3, 1], [4, 2])
            .changes([["more", [999, 20, 80, 21, 82]]]);
        const [expected] = new GroupComparison(Array(4).fill(1000), [0, 1], [2, 3])
            .changes([["more", [21, 20, 82, 80]]]);
        expect(change).toEqual(expected);
    });
});

describe("GroupComparison.changesOfMoreThan", () => {
    const comparison = new GroupComparison(Array(6).fill(1000), [0, 1, 2], [3, 4, 5]);

    it("finds what changes more than this many times, the largest one first", () => {
        const changes = comparison.changesOfMoreThan(5, [
            ["up", [10, 10, 10, 54, 54, 54]], ["not up", [10, 10, 10, 47, 47, 47]],
            ["gone", [300, 310, 290, 0, 0, 0]], ["not down", [47, 47, 47, 10, 10, 10]], ["rare", [4, 4, 4, 0, 0, 0]]
        ]);
        expect(changes).toEqual([
            { key: "gone", change: -Infinity }, { key: "up", change: expect.closeTo(Math.log2(5.4), 10) }
        ]);
    });

    it("needs the average and the typical sample to change as much, in the same direction", () => {
        const rows: [string, number[]][] = [
            ["not in one sample", [0, 100, 100, 100, 100, 100]], ["most in one sample", [10, 10, 10, 10, 10, 400]]
        ];
        expect(comparison.changesOfMoreThan(5, rows)).toEqual([]);
        expect(comparison.changesOfMoreThan(1.4, rows).map(({ key }) => key)).toEqual(["most in one sample", "not in one sample"]);
        // On average 5.8 times more, and 7 times less in the typical sample
        expect(comparison.changesOfMoreThan(5, [["only in one sample", [40, 40, 40, 0, 0, 700]]])).toEqual([]);
    });
});

describe("GroupComparison.changesNextToMiddle", () => {
    const comparison = new GroupComparison(Array(6).fill(1000), [0, 1, 2], [3, 4, 5]);
    const grows: [string, number[]] = ["grows", [100, 110, 90, 805, 795, 800]];
    const steady: [string, number[]] = ["steady", [300, 290, 310, 66, 68, 65]];
    const alsoSteady: [string, number[]] = ["also steady", [600, 600, 600, 130, 137, 134]];
    const compare = (...rows: [string, number[]][]) =>
        comparison.changesNextToMiddle(rows).map(({ key, change, isClear }) => [key, Math.round(change), isClear]);

    it("finds the one that grows, when the shares of all others shrink because of it", () => {
        expect(comparison.changes([grows, steady, alsoSteady]).map(({ isClear }) => isClear)).toEqual([true, true, true]);

        const [first, ...others] = compare(grows, steady, alsoSteady);

        expect(first).toEqual(["grows", 5, true]);
        expect(others.map(([, change, isClear]) => [Math.abs(change as number), isClear])).toEqual([[0, false], [0, false]]);
    });

    it("compares each of two with the other one", () => {
        expect(compare(grows, steady)).toEqual([["grows", 5, true], ["steady", -5, true]]);
        const [change] = comparison.changesNextToMiddle([grows, steady]);
        // 0.1 to 0.8, and 0.3 to 0.066
        expect(2 ** change.change).toBeCloseTo((0.8 / 0.1) / (0.0663 / 0.3), -1);
    });

    it("has nothing to say about one row", () => {
        expect(compare(grows)).toEqual([]);
    });
});

describe("GroupComparison.beyondFamily", () => {
    const FAMILY = 815;
    const ENZYME = "EC:1.1.1.1";

    /**
     * A family with 10 peptides of an enzyme and 60 others, with small differences between the peptides and between the
     * samples. In the last four samples there is more of the family, and even more of the enzyme.
     */
    const familyWith = ({ family = 1, enzyme = 1 }): FamilyPeptide[] => Array.from({ length: 70 }, (_, i) => {
        const annotations = i < 10 ? [ENZYME] : [];
        const amounts = Array.from({ length: 8 }, (_, sample) => {
            const amount = 20 + i % 7 + (i * 3 + sample * 5) % 4;
            return sample < 4 ? amount : amount * family * (i < 10 ? enzyme : 1);
        });
        return { family: FAMILY, annotations, amounts };
    });
    const compare = (peptides: FamilyPeptide[]) =>
        new GroupComparison(Array(8).fill(10_000), [0, 1, 2, 3], [4, 5, 6, 7]).beyondFamily(peptides);

    it.each([0.5, 1, 5])("does not report an enzyme that follows its family, with %f times as much", family => {
        const [change, ...others] = compare(familyWith({ family }));
        expect(change).toMatchObject({ family: FAMILY, annotation: ENZYME, peptides: 10, isClear: false });
        expect(change.familyChange).toBeCloseTo(Math.log2(family), 1);
        expect(others).toEqual([]);
    });

    it.each([
        { family: 1, enzyme: 3 }, { family: 1, enzyme: 0.3 }, { family: 2, enzyme: 0.4 }
    ])("finds an enzyme that does not follow its family: $enzyme times on top of $family", ({ family, enzyme }) => {
        const [change] = compare(familyWith({ family, enzyme }));
        expect(change.isClear).toBe(true);
        expect(Math.abs(change.change - Math.log2(enzyme))).toBeLessThan(0.2);
    });

    it("does not let one large peptide decide", () => {
        const peptides = familyWith({});
        peptides[0].amounts = [20, 21, 20, 21, 10_000, 10_100, 10_000, 10_100];
        expect(compare(peptides)[0].isClear).toBe(false);
    });

    it("counts every peptide for its change, not for its amount", () => {
        // Eight peptides of the enzyme go up. The other two are in the middle when the peptides are sorted by amount
        const peptides = familyWith({ enzyme: 3 });
        peptides.slice(0, 4).forEach(peptide => peptide.amounts = [2000, 2000, 2000, 2000, 6000, 6000, 6000, 6000]);
        peptides.slice(4, 6).forEach(peptide => peptide.amounts = [200, 200, 200, 200, 200, 200, 200, 200]);
        expect(compare(peptides)[0].change).toBeGreaterThan(1);
    });

    it("gives the change of the family as a share of the sample", () => {
        const [change] = new GroupComparison([1, 1, 1, 1, 5, 5, 5, 5], [0, 1, 2, 3], [4, 5, 6, 7])
            .beyondFamily(familyWith({ family: 5 }));
        expect(change.familyChange).toBeCloseTo(0, 2);
    });

    it("needs the summed amounts to change in the same direction", () => {
        // Nine peptides of the enzyme go up, and the largest goes down
        const peptides = familyWith({ enzyme: 2 });
        peptides[0].amounts = [2000, 2100, 2050, 1950, 100, 110, 100, 90];
        const [change] = compare(peptides);
        expect(change.change).toBeGreaterThan(0.9);
        expect(change.pValue).toBeLessThan(0.01);
        expect(change.isClear).toBe(false);
    });

    it("needs the summed amounts to change at least half as much", () => {
        // One peptide of the enzyme stays the same. The larger it is, the less the sum changes
        const compareWith = (amount: number) => {
            const peptides = familyWith({ enzyme: 3 });
            peptides[0].amounts = Array(8).fill(amount);
            return compare(peptides)[0];
        };
        expect(compareWith(180)).toMatchObject({ change: compareWith(200).change, isClear: true });
        expect(compareWith(200).isClear).toBe(false);
    });

    it.each([
        // The enzyme is a much larger part of the family in one sample of the first group
        { needs: "the average share", other: 10_000, sample: 3, inSample: 270 },
        // And a much smaller part in one sample of the second group
        { needs: "the share in the typical sample", other: 3000, sample: 7, inSample: 150_000 }
    ])("needs $needs to change at least half as much", ({ other, sample, inSample }) => {
        const compareWith = (amounts: number[]) => {
            const peptides = familyWith({ enzyme: 3 });
            peptides[69].amounts = amounts;
            return compare(peptides)[0];
        };
        const same = Array<number>(8).fill(other);
        expect(compareWith(same).isClear).toBe(true);
        expect(compareWith(same.with(sample, inSample)).isClear).toBe(false);
    });

    it("needs a lower p-value when there is more to compare", () => {
        const row: [string, number[]] = ["more", [20, 30, 25, 50, 80, 45]];
        const uncertain = Array.from({ length: 9 }, (_, i): [string, number[]] => [`${i}`, [50, 60, 70, 70, 60, 50]]);
        expect(comparison.changes([row])[0]).toMatchObject({ key: "more", isClear: true });
        expect(comparison.changes([row, ...uncertain])[0]).toMatchObject({ key: "more", isClear: false });
    });

    it("leaves out what is rare in both groups", () => {
        const changes = comparison.changes([["rare", [4, 5, 5, 0, 0, 0]], ["enough", [0, 0, 0, 5, 5, 5]]]);
        expect(changes.map(change => change.key)).toEqual(["enough"]);
    });

    it("compares the shares of the samples, not the amounts", () => {
        const [change] = new GroupComparison([1000, 1000, 4000, 4000], [0, 1], [2, 3])
            .changes([["same", [50, 52, 200, 208]]]);
        expect(change.change).toBeCloseTo(0, 12);
        expect(change.share).toBeCloseTo(0.051, 12);
    });

    it("gives the share in the group that has the most", () => {
        const [change] = comparison.changes([["more", [20, 21, 19, 80, 81, 79]]]);
        expect(change.share).toBeCloseTo(0.08, 12);
    });

    it("compares only the samples of the groups", () => {
        const [change] = new GroupComparison([0, 1000, 1000, 1000, 1000], [3, 1], [4, 2])
            .changes([["more", [999, 20, 80, 21, 82]]]);
        const [expected] = new GroupComparison(Array(4).fill(1000), [0, 1], [2, 3])
            .changes([["more", [21, 20, 82, 80]]]);
        expect(change).toEqual(expected);
    });
});

describe("GroupComparison.changesNextToMiddle", () => {
    const comparison = new GroupComparison(Array(6).fill(1000), [0, 1, 2], [3, 4, 5]);
    const grows: [string, number[]] = ["grows", [100, 110, 90, 805, 795, 800]];
    const steady: [string, number[]] = ["steady", [300, 290, 310, 66, 68, 65]];
    const alsoSteady: [string, number[]] = ["also steady", [600, 600, 600, 130, 137, 134]];
    const compare = (...rows: [string, number[]][]) =>
        comparison.changesNextToMiddle(rows).map(({ key, change, isClear }) => [key, Math.round(change), isClear]);

    it("finds the one that grows, when the shares of all others shrink because of it", () => {
        expect(comparison.changes([grows, steady, alsoSteady]).map(({ isClear }) => isClear)).toEqual([true, true, true]);

        const [first, ...others] = compare(grows, steady, alsoSteady);

        expect(first).toEqual(["grows", 5, true]);
        expect(others.map(([, change, isClear]) => [Math.abs(change as number), isClear])).toEqual([[0, false], [0, false]]);
    });

    it("compares each of two with the other one", () => {
        expect(compare(grows, steady)).toEqual([["grows", 5, true], ["steady", -5, true]]);
        const [change] = comparison.changesNextToMiddle([grows, steady]);
        // 0.1 to 0.8, and 0.3 to 0.066
        expect(2 ** change.change).toBeCloseTo((0.8 / 0.1) / (0.0663 / 0.3), -1);
    });

    it("has nothing to say about one row", () => {
        expect(compare(grows)).toEqual([]);
    });
});

describe("GroupComparison.beyondFamily", () => {
    const FAMILY = 815;
    const ENZYME = "EC:1.1.1.1";

    /**
     * A family with 10 peptides of an enzyme and 60 others, with small differences between the peptides and between the
     * samples. In the last four samples there is more of the family, and even more of the enzyme.
     */
    const familyWith = ({ family = 1, enzyme = 1 }): FamilyPeptide[] => Array.from({ length: 70 }, (_, i) => {
        const annotations = i < 10 ? [ENZYME] : [];
        const amounts = Array.from({ length: 8 }, (_, sample) => {
            const amount = 20 + i % 7 + (i * 3 + sample * 5) % 4;
            return sample < 4 ? amount : amount * family * (i < 10 ? enzyme : 1);
        });
        return { family: FAMILY, annotations, amounts };
    });
    const compare = (peptides: FamilyPeptide[]) =>
        new GroupComparison(Array(8).fill(10_000), [0, 1, 2, 3], [4, 5, 6, 7]).beyondFamily(peptides);

    it.each([0.5, 1, 5])("does not report an enzyme that follows its family, with %f times as much", family => {
        const [change, ...others] = compare(familyWith({ family }));
        expect(change).toMatchObject({ family: FAMILY, annotation: ENZYME, peptides: 10, isClear: false });
        expect(change.familyChange).toBeCloseTo(Math.log2(family), 1);
        expect(others).toEqual([]);
    });

    it.each([
        { family: 1, enzyme: 3 }, { family: 1, enzyme: 0.3 }, { family: 2, enzyme: 0.4 }
    ])("finds an enzyme that does not follow its family: $enzyme times on top of $family", ({ family, enzyme }) => {
        const [change] = compare(familyWith({ family, enzyme }));
        expect(change.isClear).toBe(true);
        expect(Math.abs(change.change - Math.log2(enzyme))).toBeLessThan(0.2);
    });

    it("does not let one large peptide decide", () => {
        const peptides = familyWith({});
        peptides[0].amounts = [20, 21, 20, 21, 10_000, 10_100, 10_000, 10_100];
        expect(compare(peptides)[0].isClear).toBe(false);
    });

    it("counts every peptide for its change, not for its amount", () => {
        // Eight peptides of the enzyme go up. The other two are in the middle when the peptides are sorted by amount
        const peptides = familyWith({ enzyme: 3 });
        peptides.slice(0, 4).forEach(peptide => peptide.amounts = [2000, 2000, 2000, 2000, 6000, 6000, 6000, 6000]);
        peptides.slice(4, 6).forEach(peptide => peptide.amounts = [200, 200, 200, 200, 200, 200, 200, 200]);
        expect(compare(peptides)[0].change).toBeGreaterThan(1);
    });

    it("gives the change of the family as a share of the sample", () => {
        const [change] = new GroupComparison([1, 1, 1, 1, 5, 5, 5, 5], [0, 1, 2, 3], [4, 5, 6, 7])
            .beyondFamily(familyWith({ family: 5 }));
        expect(change.familyChange).toBeCloseTo(0, 2);
    });

    it("needs the summed amounts to change in the same direction", () => {
        // Nine peptides of the enzyme go up, and the largest goes down
        const peptides = familyWith({ enzyme: 2 });
        peptides[0].amounts = [2000, 2100, 2050, 1950, 100, 110, 100, 90];
        const [change] = compare(peptides);
        expect(change.change).toBeGreaterThan(0.9);
        expect(change.pValue).toBeLessThan(0.01);
        expect(change.isClear).toBe(false);
    });

    it("needs the summed amounts to change at least half as much", () => {
        // One peptide of the enzyme stays the same. The larger it is, the less the sum changes
        const compareWith = (amount: number) => {
            const peptides = familyWith({ enzyme: 3 });
            peptides[0].amounts = Array(8).fill(amount);
            return compare(peptides)[0];
        };
        expect(compareWith(180)).toMatchObject({ change: compareWith(200).change, isClear: true });
        expect(compareWith(200).isClear).toBe(false);
    });

    it("needs the average share of the family to change at least half as much", () => {
        // In one sample of the first group, a peptide without the enzyme is hardly there. So the enzyme is most of the family
        const compareWith = (sizeOfOther: number) => {
            const peptides = familyWith({ enzyme: 3 });
            peptides[69].amounts = [sizeOfOther, sizeOfOther, sizeOfOther, 0, sizeOfOther, sizeOfOther, sizeOfOther, sizeOfOther];
            return compare(peptides)[0];
        };
        expect(compareWith(1000)).toMatchObject({ change: compareWith(100_000).change, isClear: true });
        expect(compareWith(100_000).isClear).toBe(false);
    });

    it("needs a lower p-value when there is more to compare", () => {
        const peptides = familyWith({ enzyme: 3 });
        for (const peptide of peptides.slice(0, 10)) {
            peptide.amounts = Array.from(peptide.amounts, (amount, i) => amount * [1, 1, 1, 1, 1.5, 0.4, 1, 1][i]);
        }
        expect(compare(peptides)[0]).toMatchObject({ annotation: ENZYME, isClear: true });
        peptides.slice(10).forEach((peptide, i) => peptide.annotations = [`other ${i % 6}`]);
        expect(compare(peptides).find(change => change.annotation === ENZYME)!.isClear).toBe(false);
    });

    it("adds half a spectrum to the amounts of every peptide", () => {
        const peptides = familyWith({}).map((peptide, i) => ({
            ...peptide, amounts: i < 10 ? [0, 0, 0, 0, 4, 4, 4, 4] : Array(8).fill(20)
        }));
        expect(compare(peptides)[0].change).toBeCloseTo(Math.log2(4.5 / 0.5), 12);
    });

    it("leaves out small families and annotations with few peptides", () => {
        const peptides = familyWith({ enzyme: 3 });
        expect(compare(peptides.slice(0, 49))).toEqual([]);
        expect(compare(peptides.slice(0, 50))).toHaveLength(1);
        expect(compare(peptides.slice(6))).toEqual([]);
        expect(compare(peptides.slice(5))).toHaveLength(1);
    });

    it.each([
        { inGroup: "first", samples: [0, 1, 2, 3] }, { inGroup: "second", samples: [4, 5, 6, 7] }
    ])("leaves out a family that is almost absent in the $inGroup group", ({ samples }) => {
        const compareWith = (average: number) => compare(familyWith({}).map((peptide, i) => ({
            ...peptide,
            // Only the last peptide is there, in one of the samples
            amounts: Array.from(peptide.amounts, (amount, sample) =>
                !samples.includes(sample) ? amount : i === 69 && sample === samples[0] ? 4 * average : 0)
        })));
        expect(compareWith(0)).toEqual([]);
        expect(compareWith(4.9)).toEqual([]);
        expect(compareWith(5)).toHaveLength(1);
    });

    it("measures the change without the peptides that are hardly seen", () => {
        const peptides = familyWith({ enzyme: 3 });
        peptides.slice(2, 10).forEach(peptide => peptide.amounts = [1, 1, 1, 0, 0, 0, 0, 0]);
        expect(compare(peptides)).toEqual([]);
        peptides[2].amounts = [0, 0, 0, 0, 1, 1, 1, 1];
        const [change] = compare(peptides);
        expect(change.peptides).toBe(3);
        expect(change.change).toBeGreaterThan(1);
    });

    it("leaves out a peptide that is in none of the samples", () => {
        const peptides = familyWith({ enzyme: 3 }).slice(0, 49);
        const unseen = { family: FAMILY, annotations: [ENZYME], amounts: Array(8).fill(0) };
        expect(compare([...peptides, unseen])).toEqual([]);
    });

    it("compares every family on its own, the most certain change first", () => {
        const other = familyWith({ family: 5 }).map(peptide => ({ ...peptide, family: 541000 }));
        const changes = compare([...other, ...familyWith({ enzyme: 3 })]);
        expect(changes.map(({ family, isClear }) => [family, isClear])).toEqual([[FAMILY, true], [541000, false]]);
    });
});
