/** The sum of rows that have one amount per sample. */
export function addUp(samples: number, rows: Float64Array[]): Float64Array {
    const sums = new Float64Array(samples);
    for (const row of rows) {
        for (let sample = 0; sample < samples; sample++) {
            sums[sample] += row[sample];
        }
    }
    return sums;
}
