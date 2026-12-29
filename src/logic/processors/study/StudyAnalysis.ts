import { DEFAULT_ONTOLOGY_BATCH_SIZE } from "@/logic/Constants";
import { patiently } from "@/logic/communicators/Patience";
import Pept2dataCommunicator from "@/logic/communicators/unipept/peptide/Pept2dataCommunicator";
import type { Pept2dataFilter, Pept2dataResponse } from "@/logic/communicators/unipept/peptide/Pept2dataCommunicator";
import NcbiResponseCommunicator from "@/logic/communicators/unipept/taxonomic/NcbiResponseCommunicator";
import type { NcbiId, NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import AnnotationVote, { nearMissAnnotations } from "@/logic/processors/functional/AnnotationVote";
import { familyAmounts } from "@/logic/processors/taxonomic/FamilyAmounts";
import { higherTaxa, rankAmounts } from "@/logic/processors/taxonomic/RankAmounts";
import type { HigherTaxa, OtherRank, RankAmounts } from "@/logic/processors/taxonomic/RankAmounts";
import RecognisedTaxa from "@/logic/processors/taxonomic/RecognisedTaxa";
import type { PeptidePlacement } from "@/logic/processors/taxonomic/RecognisedTaxa";
import { speciesAmounts } from "@/logic/processors/taxonomic/SpeciesAmounts";
import { MIN_PEPTIDE_LENGTH } from "@/logic/utils/PeptideSequence";
import { addUp } from "./SampleRows";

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
    /** The peptides with a match that are left out, because they can come from a contaminant. */
    contaminants: Set<string>;
    /** All taxa of the matches and the near misses. */
    taxa: Pick<NcbiTaxon, "id" | "lineage">[];
}

export interface StudyPeptide extends PeptidePlacement {
    sequence: string;
    annotations: string[];
    /** Whether it can come from animals and plants only, as far as is known. */
    isAnimalOrPlant: boolean;
    /** The higher taxa that it can only come from. Only for a peptide without a species. */
    higherTaxa?: HigherTaxa;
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
    /** The amount of the microbes of every genus, order, class and phylum in each sample. */
    otherRanks: Record<OtherRank, Map<NcbiId, Float64Array>>;
    /** The same, with the animals and plants. */
    otherRanksOfAll: RankAmounts;
    /** The genus, order, class and phylum of every species. */
    higherTaxa: Map<NcbiId, HigherTaxa>;
    /** For every species the number of peptides that match no other species. */
    ownPeptides: Map<NcbiId, number>;
    /** The species and families that are not microbes, such as the host and its food. */
    animalsAndPlants: Set<NcbiId>;
    /** The amount of all peptides together in each sample. */
    totals: Float64Array;
    /** The same, with the peptides without a match. */
    measured: Float64Array;
    /** The amount in each sample without what comes from animals and plants. */
    microbes: Float64Array;
}

/** What the analysis does: it looks up the peptides, once or more, then their taxa, and then calculates. */
export type StudyStep = "matches" | "matchesOutsideFilter" | "nearMisses" | "taxa" | "calculation";

export interface StudyProgress {
    step: StudyStep;
    /** The place of the step, from 1 to the number of steps. */
    number: number;
    steps: number;
    /** How many of the peptides or taxa of this step are looked up. The calculation has no count. */
    count?: { done: number, total: number };
}

/**
 * Analyses all samples together, so that a peptide has the same species and annotations in every sample.
 *
 * @param onProgress gets every step that has work to do, when it starts and after every answer of the API
 */
export async function analyseStudy(
    { samples, filterDuplicates, ...settings }: StudyInput,
    onProgress: (progress: StudyProgress) => void = () => undefined
): Promise<Study> {
    const steps: StudyStep[] = [
        "matches", ...(settings.filter ? ["matchesOutsideFilter" as const] : []), "nearMisses", "taxa", "calculation"
    ];
    const report = (step: StudyStep, count?: StudyProgress["count"]) =>
        onProgress({ step, number: steps.indexOf(step) + 1, steps: steps.length, count });

    const amounts = amountsPerPeptide(samples, filterDuplicates);
    const data = await fetchStudyData([...amounts.keys()], settings, (step, total) => {
        const reportDone = (done: number) => report(step, { done, total });
        if (total > 0) {
            reportDone(0);
        }
        return reportDone;
    });
    report("calculation");
    return calculateStudy(data, amounts);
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

/** @param startStep is called with what there is to look up, and gives the function that gets how much of it is done */
async function fetchStudyData(
    peptides: string[],
    { equate, tryptic, useCrap, filter, baseUrl }: Omit<StudyInput, "samples" | "filterDuplicates">,
    startStep: (step: StudyStep, total: number) => (done: number) => void
): Promise<StudyData> {
    const communicator = new Pept2dataCommunicator(baseUrl, patiently);
    const settings = { equate_il: equate, tryptic };
    const isUsed = (response: Pept2dataResponse) => !useCrap || !response.crap_filtered;

    const matches: Pept2dataResponse[] = [];
    await communicator.process(
        peptides, { ...settings, filter, cutoff: CUTOFF, report_taxa_fa: true }, match => matches.push(match),
        startStep("matches", peptides.length)
    );

    const matched = new Set(matches.map(match => match.sequence));
    if (filter) {
        // A peptide with a match outside the filter is no near miss
        const others = peptides.filter(peptide => !matched.has(peptide));
        await communicator.process(
            others, { ...settings, cutoff: 1 }, match => matched.add(match.sequence),
            startStep("matchesOutsideFilter", others.length)
        );
    }
    const unmatched = peptides.filter(peptide => !matched.has(peptide));
    // The default cutoff is enough: near misses are long, so very few of them have that many matches
    const nearMisses: Pept2dataResponse[] = [];
    await communicator.process(
        unmatched,
        { ...settings, filter, one_substitution: true, report_taxa: true },
        nearMiss => nearMisses.push(nearMiss),
        startStep("nearMisses", unmatched.length)
    );

    const data = {
        matches: matches.filter(isUsed),
        nearMisses: nearMisses.filter(isUsed),
        contaminants: new Set(matches.filter(match => !isUsed(match)).map(match => match.sequence))
    };
    const taxa = new Set<NcbiId>();
    data.matches.forEach(match => match.taxa_fa!.forEach(entry => entry.taxa.forEach(taxon => taxa.add(taxon))));
    data.nearMisses.forEach(nearMiss => nearMiss.taxa.forEach(taxon => taxa.add(taxon)));
    return {
        ...data,
        taxa: await new NcbiResponseCommunicator(baseUrl, DEFAULT_ONTOLOGY_BATCH_SIZE, patiently)
            .getResponses([...taxa], startStep("taxa", taxa.size))
    };
}

function calculateStudy(
    { matches, nearMisses, contaminants, taxa }: StudyData,
    amounts: Map<string, Float64Array>
): Study {
    const ranks = new TaxonRanks(taxa);
    const taxaOfMatches = matches.map(match => match.taxa_fa!.flatMap(entry => entry.taxa));
    const recognised = new RecognisedTaxa(ranks, taxaOfMatches, nearMisses.map(nearMiss => nearMiss.taxa));
    const vote = new AnnotationVote(ranks, taxaOfMatches);

    const higher = higherTaxa(ranks, taxa);

    const isMicrobe = (id: NcbiId) => !ranks.isAnimalOrPlant[id];

    const peptides = matches.map(({ sequence, fa, taxa_fa }, i): StudyPeptide => {
        const placement = recognised.place(taxaOfMatches[i]);
        return {
            sequence,
            ...placement,
            annotations: vote.annotationsOf({ fa, taxa_fa: taxa_fa! }),
            isAnimalOrPlant: placement.species.length > 0
                ? !placement.species.some(isMicrobe)
                : recognised.fitsAnimalsAndPlantsOnly(taxaOfMatches[i]),
            ...placement.species.length === 0 && {
                higherTaxa: higher.ofPeptide({
                    genus: recognised.genusOf(taxaOfMatches[i]), families: recognised.recognisedFamilies(taxaOfMatches[i])
                })
            },
            amounts: amounts.get(sequence)!
        };
    });
    const species = speciesAmounts(peptides);
    const families = familyAmounts(ranks, species, peptides);

    const samples = peptides[0]?.amounts.length ?? 0;
    const higherTaxaOfSpecies = new Map([...species.keys()].map(id => [id, higher.ofSpecies(id)]));
    const partsOfSpecies = [...species].map(([id, amounts]) =>
        ({ amounts, higherTaxa: higherTaxaOfSpecies.get(id)!, isAnimalOrPlant: !isMicrobe(id) }));
    const unnamed = peptides.flatMap(({ higherTaxa, ...peptide }) => higherTaxa ? [{ ...peptide, higherTaxa }] : []);
    const parts = [...partsOfSpecies, ...unnamed];
    return {
        peptides,
        nearMisses: new Map(nearMisses.map(nearMiss => [nearMiss.sequence, nearMissAnnotations(nearMiss)])),
        species,
        families,
        otherRanks: rankAmounts(parts.filter(({ isAnimalOrPlant }) => !isAnimalOrPlant)),
        otherRanksOfAll: rankAmounts(parts),
        higherTaxa: higherTaxaOfSpecies,
        ownPeptides: new Map([...species.keys()].map(id => [id, recognised.ownPeptides(id)])),
        animalsAndPlants: new Set([...species.keys(), ...families.keys()].filter(id => !isMicrobe(id))),
        totals: addUp(samples, peptides.map(({ amounts }) => amounts)),
        measured: addUp(samples, [...amounts].filter(([sequence]) => !contaminants.has(sequence)).map(([, row]) => row)),
        microbes: addUp(samples, [
            ...[...species].filter(([id]) => isMicrobe(id)).map(([, amounts]) => amounts),
            ...peptides.filter(({ species, isAnimalOrPlant }) => species.length === 0 && !isAnimalOrPlant)
                .map(({ amounts }) => amounts)
        ])
    };
}
