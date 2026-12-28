import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { correctedPValues, median, welchTest } from "./Statistics";
import type { TestResult } from "./Statistics";

/** A clear change is at least 1.5 times more or less. Changes are logarithms, so 1 is twice as much. */
const MIN_CHANGE = Math.log2(1.5);
export const isLargeChange = (change: number): boolean => Math.abs(change) >= MIN_CHANGE;
/** At most this share of the changes that pass the test is expected to be there by chance. */
export const ERROR_RATE = 0.05;
/** Nothing is said about the annotations of a family that itself changes more than 5 times. */
const MAX_FAMILY_CHANGE = Math.log2(5);
/** Added to every amount, because nothing has no logarithm. */
const SMALL_AMOUNT = 0.5;

/** The average amount that is needed in one of the groups, and for a family in both. */
const MIN_AVERAGE_AMOUNT = 5;

const MIN_FAMILY_PEPTIDES = 50;
const MIN_ANNOTATION_PEPTIDES = 5;
/** The amount, in the compared samples together, from which the change of a peptide can be measured. */
const MIN_PEPTIDE_AMOUNT = 4;
const MIN_MEASURED_PEPTIDES = 3;

/** A test that is one of many. */
interface CorrectedResult extends TestResult {
    /** The p-value, corrected for the number of tests in the same list. */
    correctedPValue: number;
    isClear: boolean;
}

/** The change is a logarithm: 1 is twice as much in the second group, and -1 is half as much. */
export interface AmountChange<K> extends CorrectedResult {
    key: K;
    /** The average share of a sample that this is, in the group that has the most of it. */
    share: number;
}

export interface FamilyPeptide {
    family: NcbiId;
    /** Each once. */
    annotations: string[];
    /** The amount in each sample. */
    amounts: ArrayLike<number>;
}

/** How much there is more or less of a family, as a logarithm. */
export interface FamilyChange {
    family: number;
    change: number;
}

/**
 * The change is a logarithm, on top of that of the family. Its direction is more reliable than its size.
 *
 * It is less certain when the family itself changes a lot, or when the samples of one group are much larger. The changes
 * of rare peptides are then measured too small, so an annotation with rare peptides seems to differ from its family.
 */
export interface AnnotationChange extends CorrectedResult {
    family: NcbiId;
    annotation: string;
    /** The change of the whole family, as a share of the sample. */
    familyChange: number;
    /** The number of peptides that the change is measured with. */
    peptides: number;
}

/** A peptide with one number for each compared sample: first those of the first group, then those of the second. */
interface MeasuredPeptide {
    amounts: number[];
    /** The logarithms of the amounts, compared with their average. Not there when the peptide is hardly seen. */
    levels?: number[];
}

/**
 * Finds what differs between two groups of samples. The amounts are numbers of spectra. Divide the intensities of a
 * sample by their average first, so that an ordinary peptide counts as one spectrum.
 *
 * Every sample must be independent: three measurements of the same person count as one sample.
 */
export default class GroupComparison {
    private readonly samples: number[];
    private readonly totals: number[];

    /**
     * @param totals the amount of all matched peptides together, for each sample, in the same unit as the other amounts
     * @param first the places of the samples of the first group in all lists of amounts, at least two
     * @param second the places of the samples of the second group, at least two
     */
    constructor(totals: ArrayLike<number>, private readonly first: number[], second: number[]) {
        this.samples = [...first, ...second];
        this.totals = this.ofSamples(totals);
        if (first.length < 2 || second.length < 2) {
            throw new Error("A group needs at least two samples");
        }
        if (new Set(this.samples).size < this.samples.length) {
            throw new Error("A sample can be used only once");
        }
        if (!this.totals.every(total => total > 0)) {
            throw new Error("Every sample needs an amount");
        }
    }

    /**
     * What there is more or less of, as a share of the sample. What is rare in both groups is left out. Compare the
     * species and the annotations in separate calls, because the number of rows decides which changes are clear.
     *
     * The change is that of the typical sample: the average of the logarithms. So one sample with a lot of it does not
     * decide. The average share must confirm a clear change: it changes in the same direction, and at least half as much.
     *
     * @param rows for everything to compare its amount in each sample
     * @param margin a change that is not larger does not count. It is a logarithm
     * @returns the changes, the most certain one first
     */
    public changes<K>(rows: Iterable<[K, ArrayLike<number>]>, margin = 0): AmountChange<K>[] {
        return judge(this.levels(rows).map(({ levels, averages, ...row }) => {
            const result = this.test(levels, margin);
            return { ...row, ...result, isConfirmed: isConfirmedBy(averages, result.change) };
        }));
    }

    /**
     * What there is more or less of, next to the row in the middle. Shares always add up to 100%, so one of them can grow
     * only because another one shrinks. The one in the middle is a better measure for what grows itself, when most rows
     * do not change.
     *
     * Two rows have no middle. Each is then compared with the other one. One row has nothing to compare with.
     *
     * @param rows see changes
     */
    public changesNextToMiddle<K>(rows: Iterable<[K, ArrayLike<number>]>): AmountChange<K>[] {
        const measured = this.levels(rows).map(({ key, share, levels }) => {
            const average = d3.mean(levels)!;
            return { key, share, levels: levels.map(level => level - average) };
        });
        if (measured.length < 2) {
            return [];
        }
        const middle = this.samples.map((_, i) => median(measured.map(({ levels }) => levels[i])));
        // The median of two rows is halfway between them, so the distance to the other row is twice as large
        const scale = measured.length === 2 ? 2 : 1;
        return judge(measured.map(({ levels, ...row }) =>
            ({ ...row, ...this.test(levels.map((level, i) => scale * (level - middle[i]))) })));
    }

    /**
     * Which annotations change more, or less, than the family that has them. When there is twice as much of a family,
     * there is twice as much of all its enzymes. This finds the enzymes that do not follow their family.
     *
     * The change of an annotation is the median of its peptides, compared with the median of all peptides of the
     * family. So one large peptide does not decide. The summed amounts and the average share of the family must
     * confirm a clear change: they change in the same direction, and at least half as much.
     *
     * When a family is almost absent in one of the groups, or changes more than 5 times, nothing can be said about its
     * annotations. It is left out.
     *
     * @param peptides the matched peptides with a family, each once. Give the EC numbers, GO terms and InterPro entries
     * in separate calls
     * @returns the changes, the most certain one first. Families and annotations with few peptides are left out
     */
    public beyondFamily(peptides: FamilyPeptide[]): AnnotationChange[] {
        const changes: (Omit<AnnotationChange, keyof CorrectedResult> & TestResult & { isConfirmed: boolean })[] = [];
        for (const [family, members] of d3.group(peptides, peptide => peptide.family)) {
            const all: MeasuredPeptide[] = [];
            const perAnnotation = new Map<string, MeasuredPeptide[]>();
            for (const { annotations, amounts } of members) {
                const peptide = this.measure(amounts);
                if (!peptide.amounts.some(amount => amount > 0)) {
                    continue;
                }
                all.push(peptide);
                for (const annotation of annotations) {
                    const own = perAnnotation.get(annotation) ?? [];
                    perAnnotation.set(annotation, own);
                    own.push(peptide);
                }
            }
            if (all.length < MIN_FAMILY_PEPTIDES || !this.isInBothGroups(all)) {
                continue;
            }

            const familyChange = this.changeOfFamily(all);
            if (isTooLarge(familyChange)) {
                continue;
            }

            const familyMedians = this.medians(all);
            const familySums = this.logSums(all);
            const familyAmounts = this.sums(all);
            for (const [annotation, own] of perAnnotation) {
                const measured = own.filter(peptide => peptide.levels).length;
                if (own.length < MIN_ANNOTATION_PEPTIDES || measured < MIN_MEASURED_PEPTIDES) {
                    continue;
                }
                const result = this.test(this.medians(own).map((median, i) => median - familyMedians[i]));
                const { change: changeOfSum } = this.test(this.logSums(own).map((sum, i) => sum - familySums[i]));
                const shares = this.sums(own).map((sum, i) => familyAmounts[i] > 0 ? sum / familyAmounts[i] : 0);
                const isConfirmed = changeOfSum / result.change >= 0.5
                    && isConfirmedBy(this.averages(shares), result.change);
                changes.push({ family, annotation, ...result, familyChange, peptides: measured, isConfirmed });
            }
        }
        return judge(changes);
    }

    /**
     * The families with enough peptides that `beyondFamily` leaves out because they change more than 5 times.
     *
     * @returns the one with the most protein first
     */
    public familiesThatChangeMost(peptides: FamilyPeptide[]): FamilyChange[] {
        return [...d3.group(peptides, peptide => peptide.family)].flatMap(([family, members]) => {
            const seen = members
                .map(({ amounts }) => ({ amounts: this.ofSamples(amounts) }))
                .filter(({ amounts }) => amounts.some(amount => amount > 0));
            const change = this.changeOfFamily(seen);
            return seen.length >= MIN_FAMILY_PEPTIDES && isTooLarge(change)
                ? [{ family, change, amount: d3.sum(this.sums(seen)) }]
                : [];
        }).sort((a, b) => b.amount - a.amount).map(({ family, change }) => ({ family, change }));
    }

    /** How much there is more or less of a family, as a share of the sample. */
    private changeOfFamily(peptides: MeasuredPeptide[]): number {
        return this.test(this.logSums(peptides).map((sum, i) => sum - Math.log2(this.totals[i]))).change;
    }

    /** The numbers of the compared samples: first those of the first group, then those of the second. */
    private ofSamples(row: ArrayLike<number>): number[] {
        return this.samples.map(sample => row[sample]);
    }

    /** The logarithms of the shares, and the average share of each group, for every row that is not rare in both groups. */
    private levels<K>(
        rows: Iterable<[K, ArrayLike<number>]>
    ): { key: K, share: number, averages: number[], levels: number[] }[] {
        const averageTotal = d3.mean(this.totals)!;
        const result = [];
        for (const [key, row] of rows) {
            const amounts = this.ofSamples(row);
            if (this.highestAverage(amounts) >= MIN_AVERAGE_AMOUNT) {
                const shares = amounts.map((amount, i) => amount / this.totals[i]);
                const levels = shares.map(share => Math.log2(share * averageTotal + SMALL_AMOUNT));
                const averages = this.averages(shares);
                result.push({ key, share: Math.max(...averages), averages, levels });
            }
        }
        return result;
    }

    private test(values: number[], margin = 0): TestResult {
        return welchTest(values.slice(0, this.first.length), values.slice(this.first.length), margin);
    }

    /** The average of each group. */
    private averages(values: number[]): number[] {
        return [d3.mean(values.slice(0, this.first.length))!, d3.mean(values.slice(this.first.length))!];
    }

    private highestAverage(values: number[]): number {
        return Math.max(...this.averages(values));
    }

    private isInBothGroups(family: MeasuredPeptide[]): boolean {
        return this.averages(this.sums(family)).every(average => average >= MIN_AVERAGE_AMOUNT);
    }

    private measure(row: ArrayLike<number>): MeasuredPeptide {
        const amounts = this.ofSamples(row);
        if (d3.sum(amounts) < MIN_PEPTIDE_AMOUNT) {
            return { amounts };
        }
        const levels = amounts.map(amount => Math.log2(amount + SMALL_AMOUNT));
        const average = d3.mean(levels)!;
        return { amounts, levels: levels.map(level => level - average) };
    }

    private medians(peptides: MeasuredPeptide[]): number[] {
        const measured = peptides.flatMap(({ levels }) => levels ? [levels] : []);
        return this.samples.map((_, i) => median(measured.map(levels => levels[i])));
    }

    private sums(peptides: MeasuredPeptide[]): number[] {
        return this.samples.map((_, i) => d3.sum(peptides, peptide => peptide.amounts[i]));
    }

    private logSums(peptides: MeasuredPeptide[]): number[] {
        return this.sums(peptides).map(sum => Math.log2(sum + SMALL_AMOUNT));
    }
}

const isTooLarge = (familyChange: number): boolean => Math.abs(familyChange) > MAX_FAMILY_CHANGE;

/**
 * Whether the averages of both groups, which the user sees, change in the same direction as the typical sample or
 * peptide, and at least half as much. Otherwise one sample decides the average.
 */
export const isConfirmedBy = ([first, second]: number[], change: number): boolean =>
    Math.log2(second / first) / change >= 0.5;

/**
 * Tells which results of a list of tests are clear, and puts the most certain one first. A result that is not confirmed
 * is never clear, but it is one of the tests.
 */
function judge<T extends TestResult & { isConfirmed?: boolean }>(results: T[]): (Omit<T, "isConfirmed"> & CorrectedResult)[] {
    const corrected = correctedPValues(results.map(({ pValue }) => pValue));
    return results
        .map(({ isConfirmed = true, ...result }, i) => ({
            ...result,
            correctedPValue: corrected[i],
            isClear: isConfirmed && corrected[i] <= ERROR_RATE && isLargeChange(result.change)
        }))
        .sort((a, b) => a.pValue - b.pValue);
}
