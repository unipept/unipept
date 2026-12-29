import * as d3 from "d3";

/** The outcome of a test of two groups of values. */
export interface TestResult {
    /** How much higher the average of the second group is. */
    change: number;
    /** The chance of a difference that is at least this large when the groups do not really differ. */
    pValue: number;
}

/**
 * Welch's t-test, in which each group has its own variance. Both groups need at least two values, of an ordinary size,
 * such as logarithms.
 *
 * @param margin a real difference that is not larger does not count. The p-value is then the chance of a result that is at
 * least as large when the real difference is the margin (McCarthy and Smyth)
 */
export function welchTest(first: number[], second: number[], margin = 0): TestResult {
    const change = d3.mean(second)! - d3.mean(first)!;
    // The variance of the average of each group
    const [a, b] = [first, second].map(values => d3.variance(values)! / values.length);
    const variance = a + b;
    if (variance < 1e-12) {
        // The values in a group are all the same, apart from rounding
        return { change, pValue: Math.abs(change) < margin + 1e-9 ? 1 : 0 };
    }
    const degreesOfFreedom = variance ** 2 / (a ** 2 / (first.length - 1) + b ** 2 / (second.length - 1));
    /** The chance that the difference is this much higher than the real one. */
    const above = (distance: number) => {
        const x = degreesOfFreedom / (degreesOfFreedom + distance ** 2 / variance);
        const chance = incompleteBeta(degreesOfFreedom / 2, 0.5, x) / 2;
        return distance < 0 ? 1 - chance : chance;
    };
    return { change, pValue: above(Math.abs(change) - margin) + above(Math.abs(change) + margin) };
}

/**
 * The p-values, corrected for the number of tests (Benjamini and Hochberg). Of all tests with a corrected p-value of at
 * most 0.05, about 5% is expected to be wrong.
 */
export function correctedPValues(pValues: number[]): number[] {
    const order = pValues.map((_, i) => i).sort((a, b) => pValues[b] - pValues[a]);
    const corrected = new Array<number>(pValues.length);
    let lowest = 1;
    order.forEach((i, place) => {
        lowest = Math.min(lowest, pValues[i] * pValues.length / (pValues.length - place));
        corrected[i] = lowest;
    });
    return corrected;
}

/** The median of at least one value. It is faster than that of d3 for a short list. */
export function median(values: number[]): number {
    const sorted = new Float64Array(values).sort();
    const middle = (sorted.length - 1) / 2;
    return (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2;
}

/** The regularised incomplete beta function, as a sum of ever smaller terms. */
function incompleteBeta(a: number, b: number, x: number): number {
    // The terms get smaller much faster on the other side
    if (x > (a + 1) / (a + b + 2)) {
        return 1 - incompleteBeta(b, a, 1 - x);
    }
    let term = Math.exp(logGamma(a + b) - logGamma(a + 1) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    let sum = term;
    for (let n = 1; term > 1e-16 * sum; n++) {
        term *= x * (a + b + n - 1) / (a + n);
        sum += term;
    }
    return sum;
}

/** The logarithm of the gamma function for a number of at least 0.5, with the method of Lanczos. */
function logGamma(x: number): number {
    const coefficients = [
        676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406,
        12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7
    ];
    const series = coefficients.reduce((sum, value, i) => sum + value / (x + i), 0.9999999999998099);
    const t = x + 6.5;
    return 0.5 * Math.log(2 * Math.PI) + (x - 0.5) * Math.log(t) - t + Math.log(series);
}
