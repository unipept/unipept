import * as d3 from "d3";

/**
 * Puts sets with largely the same elements together. It starts with every set apart, and joins the two groups that are
 * most alike until no two groups are alike enough. How alike two groups are is the average over all pairs of a set in
 * the one and a set in the other. Two sets that are alike with a third one are so not together for that reason alone.
 *
 * @param sets the elements of each set, each once. The first set is the most important one
 * @param minSimilarity the smallest share, of the elements of two sets together, that both must have
 * @returns the places of the sets of every group. The one that is most like the others comes first, then the others in
 * their order
 */
export function groupSimilarSets(sets: number[][], minSimilarity: number): number[][] {
    const similarities = pairSimilarities(sets);
    const groups = new Map(sets.map((_, i) => [i, [i]]));
    /** For two groups the sum of the similarities of all pairs. */
    const sums = similarities.map(row => new Map(row));

    const mostAlike = (group: number) => {
        let nearest = { other: -1, similarity: 0 };
        for (const [other, sum] of sums[group]) {
            const similarity = sum / groups.get(group)!.length / groups.get(other)!.length;
            if (similarity > nearest.similarity || similarity === nearest.similarity && other < nearest.other) {
                nearest = { other, similarity };
            }
        }
        return nearest;
    };
    const nearest = new Map(sets.map((_, i) => [i, mostAlike(i)]));

    for (;;) {
        const [group, { other, similarity }] = d3.greatest(nearest, ([, { similarity }]) => similarity)
            ?? [-1, { other: -1, similarity: 0 }];
        if (other < 0 || similarity < minSimilarity) {
            break;
        }
        for (const [third, sum] of sums[other]) {
            sums[third].delete(other);
            if (third !== group) {
                const joined = sum + (sums[group].get(third) ?? 0);
                sums[group].set(third, joined);
                sums[third].set(group, joined);
            }
        }
        groups.get(group)!.push(...groups.get(other)!);
        groups.delete(other);
        nearest.delete(other);
        // For the other groups, the joined one is never more alike than its most alike part was
        for (const [third, { other: old }] of nearest) {
            if (third === group || old === group || old === other) {
                nearest.set(third, mostAlike(third));
            }
        }
    }

    return [...groups.values()]
        .map(members => {
            const inOrder = members.sort((a, b) => a - b);
            const lead = d3.greatest(inOrder, i => d3.sum(inOrder, j => similarities[i].get(j) ?? 0))!;
            return [lead, ...inOrder.filter(i => i !== lead)];
        })
        .sort(([a], [b]) => a - b);
}

/** For every set the sets that share elements with it, with the share of their elements together that both have. */
function pairSimilarities(sets: number[][]): Map<number, number>[] {
    const holders = new Map<number, number[]>();
    sets.forEach((set, i) => set.forEach(element => {
        const others = holders.get(element) ?? [];
        holders.set(element, others);
        others.push(i);
    }));
    const shared = sets.map(() => new Map<number, number>());
    for (const holding of holders.values()) {
        for (const i of holding) {
            for (const j of holding) {
                if (i !== j) {
                    shared[i].set(j, (shared[i].get(j) ?? 0) + 1);
                }
            }
        }
    }
    return shared.map((row, i) => new Map([...row].map(([j, count]) =>
        [j, count / (sets[i].length + sets[j].length - count)])));
}
