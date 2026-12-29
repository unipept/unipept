import * as d3 from "d3";

/** Whether two groups of samples differ, given how much every two samples differ. */
export interface GroupsTest {
    /** The part of all differences that is between the groups, from 0 to 1. */
    explained: number;
    /** The chance that groups differ at least this much when they do not matter. */
    pValue: number;
    /** The number of ways to divide the samples in two groups of these sizes. */
    ways: number;
    /** The number of these ways that were tried. 0 when there are so few that the p-value is calculated in its place. */
    tried: number;
}

/** With fewer ways, even the rarest result would come up in more than 5% of them. */
const MIN_WAYS = 20;
/** With more ways, only this many are tried, at random. */
const MAX_TRIED = 9999;

/**
 * The test of Anderson (PERMANOVA): it divides the samples in two groups in other ways, and counts how often these
 * differ at least as much. As in the t-test of Welch, each group has its own spread (Alekseyenko). Without that, a small
 * group that varies more than the other one would often seem to differ. Groups of three samples have too few ways for that. For them, the p-value is calculated from
 * the distribution that it would have with many samples (Anderson and Robinson).
 *
 * @param distances how much every two samples differ. Those of the first group come first
 * @param sizeOfFirst the number of samples in the first group. Both groups have at least two
 */
export function groupsTest(distances: number[][], sizeOfFirst: number): GroupsTest {
    const size = distances.length;
    const squares = distances.map(row => row.map(distance => distance ** 2));
    const all = d3.range(size);
    const total = spread(squares, all);
    const isEqual = sizeOfFirst === size - sizeOfFirst;
    const ways = Math.round(choose(size, sizeOfFirst) / (isEqual ? 2 : 1));
    if (total < 1e-12) {
        return { explained: 0, pValue: 1, ways, tried: 0 };
    }

    const spreadsOf = (first: number[]): { sum: number, size: number }[] => {
        const isFirst = new Set(first);
        return [first, all.filter(sample => !isFirst.has(sample))]
            .map(own => ({ sum: spread(squares, own), size: own.length }));
    };
    const own = spreadsOf(all.slice(0, sizeOfFirst));
    const within = d3.sum(own, ({ sum }) => sum);
    const explained = Math.max(0, 1 - within / total);
    if (ways < MIN_WAYS) {
        return { explained, pValue: calculatedPValue(squares, sizeOfFirst, within, total), ways, tried: 0 };
    }

    /** What is between the groups, compared with how exactly their middles are known. */
    const differenceOf = (groups: { sum: number, size: number }[]) => (total - d3.sum(groups, ({ sum }) => sum))
        / d3.sum(groups, ({ sum, size }) => sum / size / (size - 1));
    // What is equal can differ a bit by rounding
    const enough = (1 - 1e-9) * differenceOf(own);
    const isAsGood = (first: number[]) => differenceOf(spreadsOf(first)) >= enough;
    if (ways <= MAX_TRIED) {
        // With equal groups, every way comes twice
        const found = d3.sum(combinations(size, sizeOfFirst), first => Number(isAsGood(first)));
        return { explained, pValue: found / (isEqual ? 2 : 1) / ways, ways, tried: ways };
    }
    // The same samples always give the same result
    const shuffle = d3.shuffler(d3.randomLcg(0.5));
    const found = d3.range(MAX_TRIED).filter(() => isAsGood(shuffle([...all]).slice(0, sizeOfFirst))).length;
    // The real way is one of them
    return { explained, pValue: (found + 1) / (MAX_TRIED + 1), ways, tried: MAX_TRIED };
}

/** The squares of the distances to the middle of some samples, added up. */
function spread(squares: number[][], samples: number[]): number {
    let sum = 0;
    for (let i = 1; i < samples.length; i++) {
        const row = squares[samples[i]];
        for (let j = 0; j < i; j++) {
            sum += row[samples[j]];
        }
    }
    return sum / samples.length;
}

/** The number of ways to choose some of the samples. */
const choose = (size: number, chosen: number): number =>
    d3.range(chosen).reduce((ways, i) => ways * (size - i) / (i + 1), 1);

/** All ways to choose some of the numbers below the size. */
function* combinations(size: number, chosen: number, from = 0): Generator<number[]> {
    if (chosen === 0) {
        yield [];
        return;
    }
    for (let first = from; first <= size - chosen; first++) {
        for (const others of combinations(size, chosen - 1, first + 1)) {
            yield [first, ...others];
        }
    }
}

/**
 * The chance that the ratio of the differences between and within two groups is at least this large. When the groups do
 * not matter, both are sums of squares of normal values, with the spread of the samples in each direction as weights.
 */
function calculatedPValue(squares: number[][], sizeOfFirst: number, within: number, total: number): number {
    if (within < 1e-12 * total) {
        return 0;
    }
    const size = squares.length;
    const samples = d3.range(size);
    const groupOf = (sample: number) => sample < sizeOfFirst
        ? samples.slice(0, sizeOfFirst)
        : samples.slice(sizeOfFirst);
    // The products of the samples, as seen from the middle of their group
    const products = squares.map(row => row.map(square => -square / 2));
    const seenFromMiddle = products.map((row, i) => row.map((product, j) => {
        const own = groupOf(i), others = groupOf(j);
        return product - d3.mean(own, k => products[k][j])! - d3.mean(others, k => products[i][k])!
            + d3.mean(own, k => d3.mean(others, l => products[k][l])!)!;
    }));
    const spreads = eigenvalues(seenFromMiddle).filter(value => value > 1e-12 * total);
    const ratio = (total - within) / within;
    return chanceAboveZero([
        ...spreads.map(weight => ({ weight, count: 1 })),
        ...spreads.map(weight => ({ weight: -weight * ratio, count: size - 2 }))
    ]);
}

/**
 * The chance that a sum of squares of normal values is above 0, with the method of Imhof.
 *
 * @param terms each a weight and the number of squares with that weight
 */
function chanceAboveZero(terms: { weight: number, count: number }[]): number {
    const largest = d3.max(terms, ({ weight }) => Math.abs(weight))!;
    const STEP = 0.05;
    // The integral of Imhof over the logarithm, where adding up small steps is very exact
    const area = STEP * d3.sum(d3.range(-40, 40, STEP), logarithm => {
        const u = Math.exp(logarithm);
        let angle = 0, size = 0;
        for (const { weight, count } of terms) {
            const x = weight / largest * u;
            angle += count * Math.atan(x) / 2;
            size += count * Math.log1p(x * x) / 4;
        }
        return Math.sin(angle) * Math.exp(-size);
    });
    return Math.min(1, Math.max(0, 0.5 + area / Math.PI));
}

/** The eigenvalues of a small symmetric matrix, with the method of Jacobi. */
function eigenvalues(matrix: number[][]): number[] {
    const values = matrix.map(row => [...row]);
    const size = values.length;
    const tolerance = 1e-24 * d3.sum(values.flat(), value => value ** 2);
    const pairs = d3.cross(d3.range(size), d3.range(size)).filter(([p, q]) => p < q);
    for (let round = 0; round < 60 && d3.sum(pairs, ([p, q]) => values[p][q] ** 2) > tolerance; round++) {
        for (const [p, q] of pairs) {
            if (values[p][q] === 0) {
                continue;
            }
            // Turns two directions until they are independent
            const turn = (values[q][q] - values[p][p]) / (2 * values[p][q]);
            const tangent = (turn < 0 ? -1 : 1) / (Math.abs(turn) + Math.hypot(turn, 1));
            const cosine = 1 / Math.hypot(tangent, 1), sine = tangent * cosine;
            for (const row of values) {
                [row[p], row[q]] = [cosine * row[p] - sine * row[q], sine * row[p] + cosine * row[q]];
            }
            for (let k = 0; k < size; k++) {
                const [a, b] = [values[p][k], values[q][k]];
                values[p][k] = cosine * a - sine * b;
                values[q][k] = sine * a + cosine * b;
            }
        }
    }
    return values.map((row, i) => row[i]);
}
