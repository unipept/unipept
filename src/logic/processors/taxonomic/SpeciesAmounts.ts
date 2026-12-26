import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";

/** For every species one number per sample. */
type SampleRows = Map<NcbiId, Float64Array>;

/**
 * How much there is of every species in every sample. The amount of a peptide that several species share is divided
 * over them, in proportion to the average amount of the peptides that each has for itself in that sample. It is the
 * average and not the sum, because the number of own peptides tells how many relatives a species has in UniProtKB, not
 * how much there is of it. When none of the species has an amount of its own, they get equal parts.
 *
 * @param species for every peptide the species that it can come from, each once. The amount of a peptide without a
 * species is not in the result
 * @param amounts for every peptide its amount in each sample: a number of spectra or an intensity. It is finite and at
 * least 0, and 0 when the peptide is not in the sample
 * @returns for every species its amount in each sample
 */
export function speciesAmounts(species: NcbiId[][], amounts: ArrayLike<number>[]): SampleRows {
    const samples = amounts[0]?.length ?? 0;
    const averages = averageOwnAmounts(species, amounts, samples);
    const result = emptyRows(species, samples);
    species.forEach((ids, peptide) => {
        const ownAverages = ids.map(id => averages.get(id)!);
        const rows = ids.map(id => result.get(id)!);
        for (let sample = 0; sample < samples; sample++) {
            const amount = amounts[peptide][sample];
            const total = ownAverages.reduce((sum, average) => sum + average[sample], 0);
            rows.forEach((row, i) => {
                row[sample] += amount * (total > 0 ? ownAverages[i][sample] / total : 1 / ids.length);
            });
        }
    });
    return result;
}

/** The average amount of the peptides that can come from one species only, 0 for a species without such peptides. */
function averageOwnAmounts(species: NcbiId[][], amounts: ArrayLike<number>[], samples: number): SampleRows {
    const rows = emptyRows(species, samples);
    const counts = new Map<NcbiId, number>();
    species.forEach((ids, peptide) => {
        if (ids.length === 1) {
            const [id] = ids;
            counts.set(id, (counts.get(id) ?? 0) + 1);
            rows.get(id)!.forEach((sum, sample, row) => {
                row[sample] = sum + amounts[peptide][sample];
            });
        }
    });
    for (const [id, count] of counts) {
        rows.set(id, rows.get(id)!.map(sum => sum / count));
    }
    return rows;
}

function emptyRows(species: NcbiId[][], samples: number): SampleRows {
    return new Map([...new Set(species.flat())].map(id => [id, new Float64Array(samples)]));
}
