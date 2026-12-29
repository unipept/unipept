import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { isFromTrypsin } from "./Trypsin";

interface PeptideAmounts {
    sequence: string;
    /** The species that the peptide can come from, each once. */
    species: NcbiId[];
    /**
     * The amount in each sample: a number of spectra or an intensity. It is finite and at least 0, and 0 when the
     * peptide is not in the sample.
     */
    amounts: Float64Array;
}

/** For every species one number per sample. */
type SampleRows = Map<NcbiId, Float64Array>;

/** How much there is of every species in every sample. A peptide without a species is not in the result. */
export function speciesAmounts(peptides: PeptideAmounts[]): SampleRows {
    const amountsPerSpecies = divisionOverSpecies(peptides);
    const result = emptyRows(peptides);
    for (const peptide of peptides) {
        for (const [id, amounts] of amountsPerSpecies(peptide)) {
            const row = result.get(id)!;
            amounts.forEach((amount, sample) => row[sample] += amount);
        }
    }
    return result;
}

/**
 * The amount of a peptide that several species share is divided over them, in proportion to the average amount of the
 * peptides that each has for itself in that sample. It is the average and not the sum, because the number of own
 * peptides tells how many relatives a species has in UniProtKB, not how much there is of it. When none of the species
 * has an amount of its own, they get equal parts.
 *
 * @param peptides all peptides of the study
 * @returns a function that gives for one of the peptides the amounts of each of its species
 */
export function divisionOverSpecies(
    peptides: PeptideAmounts[]
): (peptide: PeptideAmounts) => [NcbiId, Float64Array][] {
    const averages = averageOwnAmounts(peptides);
    return ({ species, amounts }) => {
        const ownAverages = species.map(id => averages.get(id)!);
        const totals = amounts.map((_, sample) =>
            ownAverages.reduce((sum, average) => sum + average[sample], 0));
        return species.map((id, i) => [id, amounts.map((amount, sample) =>
            amount * (totals[sample] > 0 ? ownAverages[i][sample] / totals[sample] : 1 / species.length))]);
    };
}

/**
 * The average amount of the peptides that can come from one species only, also counting those that are not in the
 * sample. It is 0 for a species without such peptides.
 *
 * The peptides of trypsin do not count. The laboratory adds a lot of it, so they would give the pig much of what it
 * shares with other animals, such as a human host.
 */
function averageOwnAmounts(peptides: PeptideAmounts[]): SampleRows {
    const rows = emptyRows(peptides);
    const counts = new Map<NcbiId, number>();
    for (const { sequence, species, amounts } of peptides) {
        if (species.length === 1 && !isFromTrypsin(sequence)) {
            const [id] = species;
            const row = rows.get(id)!;
            counts.set(id, (counts.get(id) ?? 0) + 1);
            amounts.forEach((amount, sample) => row[sample] += amount);
        }
    }
    for (const [id, count] of counts) {
        rows.set(id, rows.get(id)!.map(sum => sum / count));
    }
    return rows;
}

function emptyRows(peptides: PeptideAmounts[]): SampleRows {
    const samples = peptides[0]?.amounts.length ?? 0;
    const species = new Set(peptides.flatMap(peptide => peptide.species));
    return new Map([...species].map(id => [id, new Float64Array(samples)]));
}
