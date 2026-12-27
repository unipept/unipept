/** The sum of rows that have one amount per sample. */
export function addUp(samples: number, rows: Float64Array[]): Float64Array {
    const sums = new Float64Array(samples);
    rows.forEach(row => row.forEach((amount, sample) => sums[sample] += amount));
    return sums;
}
