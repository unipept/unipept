import { DEFAULT_ONTOLOGY_BATCH_SIZE } from "@/logic/Constants";
import Pept2dataCommunicator from "@/logic/communicators/unipept/peptide/Pept2dataCommunicator";
import type { Pept2dataFilter, Pept2dataResponse } from "@/logic/communicators/unipept/peptide/Pept2dataCommunicator";
import NcbiResponseCommunicator from "@/logic/communicators/unipept/taxonomic/NcbiResponseCommunicator";
import type { NcbiId, NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import AnnotationVote, { nearMissAnnotations } from "@/logic/processors/functional/AnnotationVote";
import { familyAmounts } from "@/logic/processors/taxonomic/FamilyAmounts";
import RecognisedTaxa from "@/logic/processors/taxonomic/RecognisedTaxa";
import type { PeptidePlacement } from "@/logic/processors/taxonomic/RecognisedTaxa";
import { speciesAmounts } from "@/logic/processors/taxonomic/SpeciesAmounts";
import { MIN_PEPTIDE_LENGTH } from "@/logic/utils/PeptideSequence";

/** Some peptides have more matches than the 10,000 that the API gives by default, and their species would be wrong. */
const CUTOFF = 100_000;

/**
 * The peptides of a sample on separate lines, each as often as it is measured. Or the amount of every peptide: a number
 * of spectra, or an intensity divided by the average of its sample.
 */
export type SamplePeptides = string | Map<string, number>;

export interface StudyInput {
    samples: SamplePeptides[];
    /** Every peptide counts once in a sample, whatever its amount. */
    filterDuplicates: boolean;
    equate: boolean;
    tryptic: boolean;
    useCrap: boolean;
    filter?: Pept2dataFilter;
    baseUrl: string;
}

/** What the API tells about all peptides of a study. */
interface StudyData {
    matches: Pept2dataResponse[];
    /** The peptides that match only when one amino acid is replaced. */
    nearMisses: Pept2dataResponse[];
    /** All taxa of the matches and the near misses. */
    taxa: Pick<NcbiTaxon, "id" | "lineage">[];
}

export interface StudyPeptide extends PeptidePlacement {
    sequence: string;
    annotations: string[];
    /** The amount in each sample. */
    amounts: Float64Array;
}

export interface Study {
    /** The peptides with a match. */
    peptides: StudyPeptide[];
    /**
     * The annotations of the near misses. They are less certain, and the near misses have no place in the taxonomy. So
     * their amounts do not count.
     */
    nearMisses: Map<string, string[]>;
    /** The amount of every species in each sample. */
    species: Map<NcbiId, Float64Array>;
    /** The amount of every family in each sample. */
    families: Map<NcbiId, Float64Array>;
}

/** Analyses all samples together, so that a peptide has the same species and annotations in every sample. */
export async function analyseStudy({ samples, filterDuplicates, ...settings }: StudyInput): Promise<Study> {
    const amounts = amountsPerPeptide(samples, filterDuplicates);
    return calculateStudy(await fetchStudyData([...amounts.keys()], settings), amounts);
}

/**
 * The amount in each sample of every peptide that is long enough and has an amount. The sequences are in capitals and
 * without spaces, as in the answers of the API. A peptide that is written with I and with L counts as two peptides.
 */
function amountsPerPeptide(samples: SamplePeptides[], filterDuplicates: boolean): Map<string, Float64Array> {
    const result = new Map<string, Float64Array>();
    const add = (sample: number, peptide: string, amount: number) => {
        const sequence = peptide.trim().toUpperCase();
        if (sequence.length < MIN_PEPTIDE_LENGTH || amount === 0) {
            return;
        }
        const amounts = result.get(sequence) ?? new Float64Array(samples.length);
        result.set(sequence, amounts);
        amounts[sample] = filterDuplicates ? 1 : amounts[sample] + amount;
    };
    samples.forEach((peptides, sample) => {
        if (typeof peptides === "string") {
            peptides.split("\n").forEach(peptide => add(sample, peptide, 1));
        } else {
            peptides.forEach((amount, peptide) => add(sample, peptide, amount));
        }
    });
    return result;
}

async function fetchStudyData(
    peptides: string[],
    { equate, tryptic, useCrap, filter, baseUrl }: Omit<StudyInput, "samples" | "filterDuplicates">
): Promise<StudyData> {
    const communicator = new Pept2dataCommunicator(baseUrl);
    const settings = { equate_il: equate, tryptic };
    const isUsed = (response: Pept2dataResponse) => !useCrap || !response.crap_filtered;

    const matches: Pept2dataResponse[] = [];
    await communicator.process(
        peptides, { ...settings, filter, cutoff: CUTOFF, report_taxa_fa: true }, match => matches.push(match)
    );

    const matched = new Set(matches.map(match => match.sequence));
    if (filter) {
        // A peptide with a match outside the filter is no near miss
        const others = peptides.filter(peptide => !matched.has(peptide));
        await communicator.process(others, { ...settings, cutoff: 1 }, match => matched.add(match.sequence));
    }
    // The default cutoff is enough: near misses are long, so very few of them have that many matches
    const nearMisses: Pept2dataResponse[] = [];
    await communicator.process(
        peptides.filter(peptide => !matched.has(peptide)),
        { ...settings, filter, one_substitution: true, report_taxa: true },
        nearMiss => nearMisses.push(nearMiss)
    );

    const data = { matches: matches.filter(isUsed), nearMisses: nearMisses.filter(isUsed) };
    const taxa = new Set<NcbiId>();
    data.matches.forEach(match => match.taxa_fa!.forEach(entry => entry.taxa.forEach(taxon => taxa.add(taxon))));
    data.nearMisses.forEach(nearMiss => nearMiss.taxa.forEach(taxon => taxa.add(taxon)));
    return {
        ...data,
        taxa: await new NcbiResponseCommunicator(baseUrl, DEFAULT_ONTOLOGY_BATCH_SIZE).getResponses([...taxa])
    };
}

function calculateStudy(
    { matches, nearMisses, taxa }: StudyData,
    amounts: Map<string, Float64Array>
): Study {
    const ranks = new TaxonRanks(taxa);
    const taxaOfMatches = matches.map(match => match.taxa_fa!.flatMap(entry => entry.taxa));
    const recognised = new RecognisedTaxa(ranks, taxaOfMatches, nearMisses.map(nearMiss => nearMiss.taxa));
    const vote = new AnnotationVote(ranks, taxaOfMatches);

    const peptides = matches.map(({ sequence, fa, taxa_fa }, i) => ({
        sequence,
        ...recognised.place(taxaOfMatches[i]),
        annotations: vote.annotationsOf({ fa, taxa_fa: taxa_fa! }),
        amounts: amounts.get(sequence)!
    }));
    const species = speciesAmounts(peptides);
    return {
        peptides,
        nearMisses: new Map(nearMisses.map(nearMiss => [nearMiss.sequence, nearMissAnnotations(nearMiss)])),
        species,
        families: familyAmounts(ranks, species, peptides)
    };
}
