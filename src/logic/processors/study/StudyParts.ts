import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { AmountRank, OtherRank } from "@/logic/processors/taxonomic/RankAmounts";
import { addUp } from "./SampleRows";
import type { Study } from "./StudyAnalysis";

/** The share that something has of a total, in every compared sample. */
export interface SampleShares {
    first: number[];
    second: number[];
    /** The average of each group. */
    averages: [number, number];
}

/** The share that a species, or a taxon of another rank, has of every compared sample. */
export interface TaxonPart extends SampleShares {
    id: NcbiId;
}

export interface StudyParts {
    /** The microbes, as a share of all microbes, the largest one first. */
    species: TaxonPart[];
    families: TaxonPart[];
    otherRanks: Record<OtherRank, TaxonPart[]>;
    /** The microbes, animals and plants, as a share of the whole sample. */
    organisms: Record<AmountRank, TaxonPart[]>;
    /** What is no microbe, as a share of the whole sample. */
    animalsAndPlants: { species: TaxonPart[], families: TaxonPart[] };
    /** The microbes together, as a share of the whole sample. Its id is 0. */
    microbes: TaxonPart;
    unrecognised: Unrecognised;
}

/** The protein of which the analysis cannot tell what makes it. */
export interface Unrecognised {
    /** The peptides without a match, as a share of all measured peptides. */
    match: SampleShares;
    /** The microbes of which the species or the family is not known, as a share of all microbes. */
    species: SampleShares;
    family: SampleShares;
    /** The families with peptides that belong to none of its known species, as a share of all microbes, the largest first. */
    families: TaxonPart[];
}

/**
 * The share of the amounts in the totals. It is 0 in a sample without a total.
 *
 * @param first the places of the samples of the first group in both lists
 */
export function sampleShares(
    amounts: ArrayLike<number>, totals: ArrayLike<number>, first: number[], second: number[]
): SampleShares {
    const [ofFirst, ofSecond] = [first, second].map(samples =>
        samples.map(sample => totals[sample] > 0 ? amounts[sample] / totals[sample] : 0));
    return { first: ofFirst, second: ofSecond, averages: [d3.mean(ofFirst) ?? 0, d3.mean(ofSecond) ?? 0] };
}

/**
 * The share of the amounts in those of a family. A sample without the family says nothing about what is in it, so it has
 * no share and does not count in the averages.
 */
export function sharesOfFamily(
    amounts: ArrayLike<number>, family: ArrayLike<number>, first: number[], second: number[]
): SampleShares {
    const isThere = (sample: number) => family[sample] > 0;
    return sampleShares(amounts, family, first.filter(isThere), second.filter(isThere));
}

/** What is left of the samples next to these parts. It can be a bit below 0 by rounding, and is then 0. */
export function restOf(parts: SampleShares[]): SampleShares {
    const without = (sharesOf: (part: SampleShares) => number[]) =>
        sharesOf(parts[0]).map((_, i) => Math.max(0, 1 - d3.sum(parts, part => sharesOf(part)[i])));
    const [first, second] = [without(part => part.first), without(part => part.second)];
    return { first, second, averages: [d3.mean(first) ?? 0, d3.mean(second) ?? 0] };
}

/**
 * How large a part every species and family is of the compared samples. What is in none of them is left out.
 *
 * @param first the places of the samples of the first group in the study
 */
export function studyParts(study: Study, first: number[], second: number[]): StudyParts {
    const partOf = (id: NcbiId, amounts: Float64Array, totals: Float64Array): TaxonPart =>
        ({ id, ...sampleShares(amounts, totals, first, second) });
    const sharesOf = (rows: [NcbiId, Float64Array][], totals: Float64Array) => rows
        .map(([id, amounts]) => partOf(id, amounts, totals))
        .filter(({ averages }) => d3.sum(averages) > 0)
        .sort((a, b) => d3.sum(b.averages) - d3.sum(a.averages));
    const partsOf = (rows: Map<NcbiId, Float64Array>, areMicrobes: boolean) => sharesOf(
        [...rows].filter(([id]) => study.animalsAndPlants.has(id) !== areMicrobes),
        areMicrobes ? study.microbes : study.totals
    );
    /** The share of the totals that is in none of the rows. What is left can be a bit below 0 by rounding. */
    const shareWithout = (rows: Float64Array[], totals: Float64Array) => {
        const known = addUp(totals.length, rows);
        return sampleShares(totals.map((total, i) => Math.max(0, total - known[i])), totals, first, second);
    };
    const microbesOf = (rows: Map<NcbiId, Float64Array>) =>
        [...rows].filter(([id]) => !study.animalsAndPlants.has(id)).map(([, amounts]) => amounts);

    return {
        species: partsOf(study.species, true),
        families: partsOf(study.families, true),
        otherRanks: Object.fromEntries(OTHER_RANKS.map(rank =>
            [rank, partsOf(study.otherRanks[rank], true)])) as StudyParts["otherRanks"],
        organisms: mapRanks(organismRows(study), rows => sharesOf([...rows], study.totals)),
        animalsAndPlants: { species: partsOf(study.species, false), families: partsOf(study.families, false) },
        microbes: partOf(0, study.microbes, study.totals),
        unrecognised: {
            match: shareWithout([study.totals], study.measured),
            species: shareWithout(microbesOf(study.species), study.microbes),
            family: shareWithout(microbesOf(study.families), study.microbes),
            families: partsOf(d3.rollup(
                study.peptides.filter(({ species, family }) => species.length === 0 && family !== 0),
                peptides => addUp(study.totals.length, peptides.map(({ amounts }) => amounts)),
                ({ family }) => family
            ), true)
        }
    };
}

/** The amounts of all species, families and other taxa, whether they are microbes or not. */
export const organismRows = ({ species, families, otherRanksOfAll }: Study): Record<AmountRank, Map<NcbiId, Float64Array>> =>
    ({ species, family: families, ...otherRanksOfAll });

/** Does the same for every rank. */
export const mapRanks = <T, U>(ranks: Record<AmountRank, T>, toResult: (value: T) => U) =>
    Object.fromEntries(Object.entries(ranks).map(([rank, value]) => [rank, toResult(value)])) as Record<AmountRank, U>;

/** How large a change is, as a share. */
export const changeSize = ({ averages: [first, second] }: Pick<SampleShares, "averages">) => Math.abs(second - first);

/**
 * The order of every list with changes: first the clear ones, the largest gain or loss on top, and then the others.
 * Those, and changes of the same size, keep the order that they have.
 */
export const changesFirst = <T extends Pick<SampleShares, "averages"> & { change?: { isClear: boolean } }>(rows: T[]): T[] =>
    d3.sort(rows, ({ change }) => !change?.isClear, row => row.change?.isClear ? -changeSize(row).toFixed(6) : 0);

/** The parts of a sample, from what we know best to what we do not know. */
export const NAMED_PARTS = ["species", "family", "higher", "animalsAndPlants", "none"] as const;

/**
 * How much of a sample we could give a name: the microbes of which we know the species, only the family or only a higher
 * group, the animals and plants, and the peptides without a match. Together they are all measured peptides.
 */
export function namedParts({ unrecognised, microbes }: Pick<StudyParts, "unrecognised" | "microbes">) {
    const partsOf = (group: "first" | "second") => microbes[group].map((ofMicrobes, i) => {
        const [match, species, family] = [unrecognised.match, unrecognised.species, unrecognised.family].map(part => part[group][i]);
        const matched = 1 - match;
        return {
            species: matched * ofMicrobes * (1 - species),
            family: matched * ofMicrobes * (species - family),
            higher: matched * ofMicrobes * family,
            animalsAndPlants: matched * (1 - ofMicrobes),
            none: match
        };
    });
    return { first: partsOf("first"), second: partsOf("second") };
}

/** The clear change with the largest gain, and the one with the largest loss, in share of all microbes. */
export function largestClearChanges<T extends TaxonPart & { change?: { isClear: boolean } }>(
    taxa: T[]
): { growth?: T, loss?: T } {
    const gain = ({ averages: [first, second] }: T) => second - first;
    const clear = taxa.filter(({ change }) => change?.isClear);
    return {
        growth: d3.greatest(clear.filter(taxon => gain(taxon) > 0), gain),
        loss: d3.least(clear.filter(taxon => gain(taxon) < 0), gain)
    };
}
