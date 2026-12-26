import * as d3 from "d3";

/** The outcome of a test of two groups of values. */
export interface TestResult {
    /** How much higher the average of the second group is. */
    change: number;
    /** The chance of a difference that is at least this large when the groups do not really differ. */
    pValue: number;
}

/** Welch's t-test, in which each group has its own variance. Both groups need at least two values. */
export function welchTest(first: number[], second: number[]): TestResult {
    const change = d3.mean(second)! - d3.mean(first)!;
    // The variance of the average of each group
    const [a, b] = [first, second].map(values => d3.variance(values)! / values.length);
    const variance = a + b;
    if (variance < 1e-12) {
        return { change, pValue: Math.abs(change) < 1e-9 ? 1 : 0 };
    }
    const degreesOfFreedom = variance ** 2 / (a ** 2 / (first.length - 1) + b ** 2 / (second.length - 1));
    const x = degreesOfFreedom / (degreesOfFreedom + change ** 2 / variance);
    return { change, pValue: incompleteBeta(degreesOfFreedom / 2, 0.5, x) };
}

/**
 * The highest p-value to accept, so that at most the given share of all that is accepted is expected to be wrong
 * (Benjamini and Hochberg). It is -1 when nothing can be accepted.
 */
export function highestAcceptedPValue(pValues: number[], errorRate: number): number {
    const sorted = Float64Array.from(pValues).sort();
    return sorted.findLast((pValue, i) => pValue <= errorRate * (i + 1) / sorted.length) ?? -1;
}

/** The median of at least one value. It is much faster than that of d3, because it sorts a typed array. */
export function median(values: number[]): number {
    const sorted = Float64Array.from(values).sort();
    const middle = (sorted.length - 1) / 2;
    return (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2;
}

/** The regularised incomplete beta function. */
function incompleteBeta(a: number, b: number, x: number): number {
    if (x <= 0 || x >= 1) {
        return x <= 0 ? 0 : 1;
    }
    const factor = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2)
        ? factor * betaFraction(a, b, x) / a
        : 1 - factor * betaFraction(b, a, 1 - x) / b;
}

/** The continued fraction of the incomplete beta function, with the method of Lentz. */
function betaFraction(a: number, b: number, x: number): number {
    const awayFromZero = (value: number) => Math.abs(value) > 1e-30 ? value : 1e-30;
    let c = 1;
    let d = 1 / awayFromZero(1 - (a + b) * x / (a + 1));
    let result = d;
    for (let m = 1; m < 200; m++) {
        const even = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m));
        const odd = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
        for (const step of [even, odd]) {
            d = 1 / awayFromZero(1 + step * d);
            c = awayFromZero(1 + step / c);
            result *= d * c;
        }
        if (Math.abs(d * c - 1) < 1e-10) {
            break;
        }
    }
    return result;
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
