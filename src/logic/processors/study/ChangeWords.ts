import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { formatNumber, plural } from "@/logic/utils/Formatting";

/** The answer of a page that needs a test. */
export const TOO_SMALL_TEXT =
    "The groups are too small to tell which changes are clear. That needs at least three samples in each group.";

/** Below this p-value, only that it is smaller is given. */
const SMALLEST_P_VALUE = 1e-4;
const SMALLEST_SHARE = 1e-4;
/** A smaller change is written as "about the same". It is a logarithm. */
const SMALLEST_CHANGE = Math.log2(1.05);

/** A share as a percentage with two digits that matter, for example 46%, 2.7% or 0.41%. */
export function shareText(share: number): string {
    if (share === 0) {
        return "0%";
    }
    return share < SMALLEST_SHARE ? "<0.01%" : `${twoDigits(100 * share)}%`;
}

/** A large part in whole percents, for example 86%. */
export const percentText = (part: number): string => `${Math.round(100 * part)}%`;

/** "F. prausnitzii" for "Faecalibacterium prausnitzii". Names of another form, such as "Prevotella sp. 1", stay whole. */
export const shortName = (species: string): string => species.replace(/^([A-Z])[a-z]+ (?=[a-z-]+$)/, "$1. ");

/** How much more or less there is in the second group, for example "1.5 times more" or "only in Healthy". */
export function timesText(first: number, second: number, [firstGroup, secondGroup]: [string, string]): string {
    if (first === 0 && second === 0) {
        return "not seen";
    }
    if (first === 0 || second === 0) {
        return `only in ${first === 0 ? secondGroup : firstGroup}`;
    }
    return sizeText(Math.log2(second / first));
}

/** The answer to the question whether there is more or less of something, when it is yes. */
export function yesText([first, second]: [number, number], groups: [string, string]): string {
    if (first === 0 || second === 0) {
        return `Yes, it is ${timesText(first, second, groups)}`;
    }
    const isSmall = Math.max(first / second, second / first) < 1.05;
    const size = isSmall ? "a little " + (second > first ? "more" : "less") : timesText(first, second, groups);
    return `Yes, there is ${size} of it in ${groups[1]}`;
}

/** The size of a change, which is a logarithm: 1 is written as "2 times more". */
export function sizeText(change: number): string {
    const times = 2 ** Math.abs(change);
    const direction = change > 0 ? "more" : "less";
    if (times < 1.05) {
        return "about the same";
    }
    if (times >= 10) {
        return `more than 10 times ${direction}`;
    }
    // From 1.5 times on, a change can be clear. So what is just below it is not written as 1.5
    const isJustTooSmall = times >= 1.45 && times < 1.495;
    return `${Number(times.toFixed(isJustTooSmall ? 2 : 1))} times ${direction}`;
}

/** How many clear changes there are, and where most of them go, for example "108 clear changes. Most go up." */
export function changesText(changes: { isMore: boolean }[]): string {
    const all = changes.length;
    const up = changes.filter(({ isMore }) => isMore).length;
    const direction = 2 * up === all ? "Half of them go up" : `${up === 0 || up === all
        ? all === 1 ? "It goes" : "All go"
        : "Most go"} ${2 * up > all ? "up" : "down"}`;
    return `${plural(all, "clear change", "clear changes")}. ${direction}.`;
}

/** Whether the samples of different groups differ more than those of the same group, in all that they are compared by. */
export function groupsText(
    pairs: Partial<Record<"species" | "pathways", { isClear: boolean, isChance: boolean }>>
): string {
    const inThose = (isOne: (pairs: { isClear: boolean, isChance: boolean }) => boolean) => (["species", "pathways"] as const)
        .filter(by => pairs[by] && isOne(pairs[by])).map(by => `in ${by}`).join(" and ");
    const clear = inThose(({ isClear }) => isClear);
    const doubts = [
        [inThose(({ isChance }) => isChance), "this can be chance"],
        [inThose(({ isClear, isChance }) => !isClear && !isChance), "the samples within a group differ as much"]
    ].filter(([where]) => where).map(([where, why]) => `${where} ${why}`).join(", and ");
    if (!clear) {
        return `We cannot tell whether the groups differ: ${doubts}.`;
    }
    return `The groups differ more than the samples within a group ${clear}${doubts && `, but ${doubts}`}.`;
}

/** What happens to the species or family with the largest gain or loss, for example "almost disappears". */
export function gainText([first, second]: [number, number]): string {
    if (second > first) {
        return first === 0 ? "is new" : "gains most";
    }
    return second === 0 ? "disappears" : second < first / 5 ? "almost disappears" : "loses most";
}

/** What a species can really be, given the number of peptides that match no other species in UniProtKB. */
export function identityText(ownPeptides: number): string {
    if (ownPeptides >= 100) {
        return "This species, or another one of its genus";
    }
    if (ownPeptides >= 20) {
        return "This species, or a close relative";
    }
    return ownPeptides >= 5
        ? "Probably this species, or a close relative"
        : "Cannot be told apart from a close relative";
}

/** That a row stands for more than one pathway, for example "and 2 other pathways". */
export const otherPathwaysText = (count: number): string => `and ${plural(count, "other pathway", "other pathways")}`;

/**
 * Whether a change is clear.
 *
 * @param result there is none when there is too little to test
 * @param averages those of both groups, when they are beside this text. They can go the other way than the test
 * @param compared what the test compares
 */
export function verdictText(
    result?: { change: number, isClear: boolean }, averages?: [number, number], compared: "samples" | "peptides" = "samples"
): string {
    if (!result) {
        return "too little to test";
    }
    if (result.isClear) {
        return "clear";
    }
    return averages && isOpposite(result.change, averages) ? `not clear: the ${compared} do not agree` : "not clear";
}

/** Whether a change goes up and the averages down, or the other way, when neither of them stays "about the same". */
export function isOpposite(change: number, [first, second]: [number, number]): boolean {
    const ofAverages = Math.log2(second / first);
    return change * ofAverages < 0 && Math.min(Math.abs(change), Math.abs(ofAverages)) >= SMALLEST_CHANGE;
}

/** How often chance alone gives a difference that is at least this large. */
export function chanceText(pValue: number): string {
    return `By chance alone, a difference like this comes up in ${studiesText(pValue)} (p\u00a0${pValueText(pValue).replace(/^(?!<)/, "=\u00a0")}).`;
}

/**
 * In which families a function changes, for example "Clear in Lachnospiraceae" or "Not clear in 3 families".
 *
 * @param changes one for every family in which it was tested
 */
export function insideFamiliesText(
    changes: { family: NcbiId, isClear: boolean }[], nameOf: (family: NcbiId) => string
): string {
    if (changes.length === 0) {
        return "Too little to test";
    }
    const clear = changes.filter(({ isClear }) => isClear);
    const families = clear.length > 0 ? clear : changes;
    const where = families.length === 1 ? nameOf(families[0].family) : `${families.length} families`;
    return `${clear.length > 0 ? "Clear" : "Not clear"} in ${where}`;
}

/**
 * Which functions change in all microbes together, for example "12 enzymes and 1 pathway". GO terms are only counted
 * without a changed enzyme, and InterPro entries without both, because they are often other names for the same protein.
 *
 * @returns nothing when none of them changes
 */
export function changedFunctionsText(
    { EC, GO, IPR, KEGG = [] }: Record<"EC" | "GO" | "IPR", ChangedFunction[]> & { KEGG?: ChangedFunction[] }
): string | undefined {
    const textOf = (functions: ChangedFunction[], one: string, many: string) => {
        const count = functions.filter(({ change }) => change?.isClear).length;
        return count > 0 ? [plural(count, one, many)] : [];
    };
    const [proteins] = [
        ...textOf(EC, "enzyme", "enzymes"), ...textOf(GO, "GO term", "GO terms"),
        ...textOf(IPR, "InterPro entry", "InterPro entries")
    ];
    return [...proteins ? [proteins] : [], ...textOf(KEGG, "pathway", "pathways")].join(" and ") || undefined;
}
interface ChangedFunction {
    change?: { isClear: boolean };
}

/** A part of a change of the share, for example "+1.8 of every 100 proteins". */
export const partText = (part: number): string => `${partNumber(part)} of every 100 proteins`;

/** The same without the unit, for example "+1.8". */
export function partNumber(part: number): string {
    if (Math.abs(part) < SMALLEST_SHARE) {
        return part === 0 ? "0" : "less than 0.01";
    }
    return `${part > 0 ? "+" : "−"}${twoDigits(100 * Math.abs(part))}`;
}

/** A number with its name, for a list. */
export interface Fact {
    name: string;
    value: string;
}

/**
 * The numbers behind the answer to the question whether something can be chance.
 *
 * @param cause what gives a difference that is at least this large, in so many studies
 */
export const chanceFacts = (pValue: number, cause = "Chance alone gives this in"): Fact[] =>
    [{ name: cause, value: studiesText(pValue) }, { name: "p-value", value: pValueText(pValue) }];

/** The p-value after the correction for everything that was tested together, for example "4 species". */
export const correctedFact = (correctedPValue: number, tests: string): Fact =>
    ({ name: `Corrected for ${tests}`, value: pValueText(correctedPValue) });


/** In how many studies something happens that has this chance. */
function studiesText(pValue: number): string {
    if (pValue < SMALLEST_P_VALUE) {
        return `fewer than 1 of ${formatNumber(1 / SMALLEST_P_VALUE)} studies`;
    }
    if (pValue >= 0.995) {
        return "nearly every study";
    }
    if (pValue >= 0.095) {
        return `about ${Math.round(100 * pValue)} of 100 studies`;
    }
    return `about 1 of ${formatNumber(Number((1 / pValue).toPrecision(2)))} studies`;
}

/** With more digits when the value is so close to the limit of 0.05 that it would look the same. */
export function pValueText(pValue: number): string {
    if (pValue < SMALLEST_P_VALUE) {
        return `<\u00a0${SMALLEST_P_VALUE}`;
    }
    const isAtLimit = pValue !== 0.05 && Number(pValue.toPrecision(2)) === 0.05;
    return isAtLimit ? `${Number(pValue.toFixed(4))}` : twoDigits(pValue);
}

function twoDigits(value: number): string {
    const digits = Math.max(0, 1 - Math.floor(Math.log10(value)));
    return value.toFixed(digits);
}
