import { describe, expect, it } from "vitest";
import { groupSimilarSets } from "./SimilarSets";

describe("groupSimilarSets", () => {
    it("keeps sets without shared elements apart, in their order", () => {
        expect(groupSimilarSets([[1, 2], [3], [4, 5]], 0.33)).toEqual([[0], [1], [2]]);
        expect(groupSimilarSets([], 0.33)).toEqual([]);
    });

    it("joins sets that share enough of their elements", () => {
        // The first and the third share 1 of 3 elements, the first and the second 1 of 4
        expect(groupSimilarSets([[1, 2], [2, 3, 4], [1, 5]], 0.33)).toEqual([[0, 2], [1]]);
    });

    it("does not join two sets because both are like a third one", () => {
        // The third one is alike with both, but the first two share only 1 of 4 elements
        expect(groupSimilarSets([[1, 2, 3], [3, 4], [2, 3, 4, 5]], 0.33)).toEqual([[0], [1, 2]]);
        expect(groupSimilarSets([[1, 2], [1, 2, 3, 4], [3, 4]], 0.33)).toEqual([[0, 1], [2]]);
    });

    it("starts a group with the one that is most like the others", () => {
        expect(groupSimilarSets([[1, 2, 3, 4], [1, 2, 3], [1, 2, 3, 5], [9]], 0.33)).toEqual([[1, 0, 2], [3]]);
    });

    it("averages over the pairs when it joins groups", () => {
        // Both pairs are the same, and between the pairs every similarity is 1 of 3
        const sets = [[1, 2], [1, 2], [2, 3], [2, 3]];

        expect(groupSimilarSets(sets, 0.33)).toEqual([[0, 1, 2, 3]]);
        expect(groupSimilarSets(sets, 0.34)).toEqual([[0, 1], [2, 3]]);
    });
});
