import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { correctedPValues, welchTest } from "@/logic/processors/comparison/Statistics";
import { pathwaysOf } from "./MicrobePathways";
import type { Microbe, MicrobePathways } from "./MicrobePathways";
import { groupSimilarSets } from "./SimilarSets";
import type { SampleShares } from "./StudyParts";

/** With a smaller amount in a group, all samples together, nobody can tell what a microbe makes there. */
const MIN_GROUP_AMOUNT = 100;
/** A reason, or both together, must be at least this share of the change. */
const MAIN_SHARE = 2 / 3;
/** The corrected p-value up to which one reason is clearly larger than the other one. */
const ERROR_RATE = 0.05;
/** Two pathways are the same proteins when at least this share of their peptides is in both. */
const SAME_PEPTIDES = 0.5;

/** The two reasons of a change: there are more or fewer of the microbes, or they make more or less of it. */
export type Reason = "number" | "making";

/** What one microbe adds to the change of a pathway, for each reason. A share of the protein of all microbes. */
export interface Contribution extends Record<Reason, number>, Microbe {}

/** A pathway that changes clearly in all microbes together, and why. The shares are of the protein of all microbes. */
export interface PathwayReason extends AmountChange<string>, SampleShares {
    /** Other pathways that change in the same direction, and that are largely the same peptides. */
    samePeptides: string[];
    /** Together with the unknown part, these are the change of the average share. */
    contributions: Contribution[];
    /** The part of the change that comes from peptides of which not even the family is known. */
    unknown: number;
    /** Not there when it is not clear that one reason is larger than the other one. */
    reason?: Reason | "both";
    /** The chance of a difference between the reasons that is at least this large, when they are equally large. */
    reasonPValue: number;
    /** The p-value, corrected for the number of pathways with a clear change. */
    correctedReasonPValue: number;
}

export interface PathwayReasons {
    /** The number of pathways that were tested. */
    tested: number;
    /** The most certain change first. */
    reasons: PathwayReason[];
}

/** One number per sample, for each group. */
type GroupValues = [first: number[], second: number[]];

/** A share that one microbe makes, divided over the reasons. */
interface SplitShare extends Record<Reason, GroupValues> {
    microbe: Microbe;
}

/**
 * Why the pathways of all microbes together change. A pathway can grow because there are more of the microbes that have
 * it, or because the same microbes make more of it. For every microbe, each part is measured with the average of the
 * other one. So neither goes first, and together they are exactly the change.
 *
 * @param leftOut the families that change too much themselves to say that they make more or less
 */
export function pathwayReasons(
    { peptides, comparison, sharesOf, perPathway, changes, microbesOf, microbeOf }: MicrobePathways,
    first: number[],
    second: number[],
    leftOut: Set<NcbiId>
): PathwayReasons {
    const allMicrobes = microbesOf(peptides);
    const beyondFamily = comparison
        .beyondFamily(peptides
            .filter(({ family }) => family !== 0 && !leftOut.has(family))
            .map(peptide => ({ ...peptide, annotations: pathwaysOf(peptide) })))
        .filter(({ isClear }) => isClear);

    const split = withoutDoubles(changes.filter(({ isClear }) => isClear), perPathway).map(change => {
        const { places, amounts } = perPathway.get(change.key)!;
        const parts = [...microbesOf(places.map(place => peptides[place]))].map(([key, ofPathway]): SplitShare => {
            const all = allMicrobes.get(key)!;
            const microbe = microbeOf(key);
            const canTell = [first, second].every(group => d3.sum(group, sample => all[sample]) >= MIN_GROUP_AMOUNT);
            const isConfirmed = (makesMore: boolean) => beyondFamily.some(other => other.annotation === change.key
                && other.family === microbe.family && other.change > 0 === makesMore);
            return {
                microbe,
                ...canTell && key !== 0
                    ? splitShare(sharesOf(all), sharesOf(ofPathway), isConfirmed)
                    : onlyNumber(sharesOf(ofPathway))
            };
        });
        const known = parts.filter(({ microbe }) => microbe.species !== undefined || microbe.family !== 0);
        return {
            ...change,
            ...sharesOf(amounts),
            contributions: known.map(({ microbe, number, making }) =>
                ({ ...microbe, number: differenceOf(number), making: differenceOf(making) })),
            unknown: d3.sum(parts.filter(part => !known.includes(part)), ({ number }) => differenceOf(number)),
            reasonPValue: compareReasons(known)
        };
    });
    const corrected = correctedPValues(split.map(({ reasonPValue }) => reasonPValue));
    return {
        tested: changes.length,
        reasons: split.map((pathway, i) => ({
            ...pathway,
            correctedReasonPValue: corrected[i],
            reason: corrected[i] <= ERROR_RATE ? mainReason(pathway) : undefined
        }))
    };
}

/** How much higher the average of the second group is. */
const differenceOf = ([first, second]: GroupValues) => d3.mean(second)! - d3.mean(first)!;

/** Leaves out the changes that are largely the same peptides as a more certain one, which gets their pathways. */
function withoutDoubles(
    changes: AmountChange<string>[], perPathway: MicrobePathways["perPathway"]
): (AmountChange<string> & { samePeptides: string[] })[] {
    return [true, false]
        .flatMap(isMore => {
            const ofDirection = changes.filter(({ change }) => change > 0 === isMore);
            return groupSimilarSets(ofDirection.map(({ key }) => perPathway.get(key)!.places), SAME_PEPTIDES)
                .map(([lead, ...others]) =>
                    ({ ...ofDirection[lead], samePeptides: others.map(i => ofDirection[i].key) }));
        })
        .sort((a, b) => a.pValue - b.pValue);
}

const onlyNumber = ({ first, second }: SampleShares): Record<Reason, GroupValues> =>
    ({ number: [first, second], making: [first.map(() => 0), second.map(() => 0)] });

/**
 * Divides the share of a pathway that one microbe makes into two parts, for every sample. Between the groups, one part
 * changes with the number of microbes, and the other one with what each makes.
 *
 * When a microbe becomes rare, its rare proteins are not seen any more, so that it seems to make less of them. So a
 * microbe that changes a lot only makes more or less of a pathway when its own peptides confirm it. Otherwise, all of
 * the change is the number.
 *
 * @param microbe the share that the microbe is, which is not 0 in both groups
 * @param pathway the share of the pathway that comes from the microbe
 * @param isConfirmed whether the peptides of its family show that it makes more of the pathway, or less
 */
function splitShare(
    microbe: SampleShares, pathway: SampleShares, isConfirmed: (makesMore: boolean) => boolean
): Record<Reason, GroupValues> {
    /** The share of its own protein that the microbe uses for the pathway. */
    const rates = [0, 1].map(group => pathway.averages[group] / microbe.averages[group]);
    const makesMore = rates[1] > rates[0];
    const change = Math.log2(microbe.averages[1] / microbe.averages[0]);
    if (isLargeChange(change) && change > 0 === makesMore && !isConfirmed(makesMore)) {
        return onlyNumber(pathway);
    }
    const [averageShare, averageRate] = [d3.mean(microbe.averages)!, d3.mean(rates)!];
    const makingOf = (group: number, shares: number[], ofPathway: number[]) => shares.map((share, i) =>
        averageShare * (rates[group] + (ofPathway[i] - rates[group] * share) / microbe.averages[group]));
    return {
        number: [microbe.first.map(share => share * averageRate), microbe.second.map(share => share * averageRate)],
        making: [makingOf(0, microbe.first, pathway.first), makingOf(1, microbe.second, pathway.second)]
    };
}

/** The p-value of the difference between the two reasons, of all microbes together. */
function compareReasons(parts: Record<Reason, GroupValues>[]): number {
    const [first, second] = [0, 1].map(group => parts
        .map(({ number, making }) => number[group].map((value, i) => value - making[group][i]))
        .reduce((sums, values) => sums.map((sum, i) => sum + values[i]), parts[0]?.number[group].map(() => 0) ?? []));
    // Shares are small, and the test needs values of an ordinary size
    const size = d3.max([...first, ...second], Math.abs) || 1;
    return parts.length === 0 ? 1 : welchTest(first.map(value => value / size), second.map(value => value / size)).pValue;
}

/** The largest reason when it is most of the change, or else both. Nothing when most of the change is unknown. */
function mainReason({ contributions, averages }: Pick<PathwayReason, "contributions" | "averages">): PathwayReason["reason"] {
    const change = averages[1] - averages[0];
    const shareOf = (reason: Reason) => d3.sum(contributions, part => part[reason]) / change;
    const largest = shareOf("number") >= shareOf("making") ? "number" : "making";
    if (shareOf(largest) >= MAIN_SHARE) {
        return largest;
    }
    return shareOf("number") + shareOf("making") >= MAIN_SHARE ? "both" : undefined;
}
