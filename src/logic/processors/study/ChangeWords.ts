import { formatNumber, plural } from "@/logic/utils/Formatting";

/** The answer of a page that needs a test. */
export const TOO_SMALL_TEXT =
    "The groups are too small to tell which changes are clear. That needs at least three samples in each group.";

/** Below this p-value, only that it is smaller is given. */
const SMALLEST_P_VALUE = 1e-4;
const SMALLEST_SHARE = 1e-4;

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

/** How many clear changes there are, for example "3 clear changes: 1 goes up and 2 go down." */
export function changesText(changes: { isMore: boolean }[]): string {
    const all = changes.length;
    const up = changes.filter(({ isMore }) => isMore).length;
    const goes = (count: number) => `${formatNumber(count)} ${count === 1 ? "goes" : "go"}`;
    const direction = up === 0 || up === all
        ? `${all === 1 ? "it goes" : "all go"} ${up > 0 ? "up" : "down"}`
        : `${goes(up)} up and ${goes(all - up)} down`;
    return `${plural(all, "clear change", "clear changes")}: ${direction}.`;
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

/** Whether a change is clear. There is no result when there is too little to test. */
export function verdictText(result?: { isClear: boolean }): string {
    if (!result) {
        return "too little to test";
    }
    return result.isClear ? "clear" : "not clear";
}

/** How often chance alone gives a difference that is at least this large. */
export function chanceText(pValue: number): string {
    return `By chance alone, a difference like this comes up ${studiesText(pValue)} (${pValueText(pValue)}).`;
}

/** How often two reasons that are equally large would seem to differ at least this much. */
export function reasonChanceText(pValue: number): string {
    return "If both reasons were equally large, a difference like this would come up "
        + `${studiesText(pValue)} (${pValueText(pValue)}).`;
}

/** How often chance gives a difference that is at least this large, when what is really there differs 1.2 times. */
export function marginChanceText(pValue: number): string {
    return "If the real difference were 1.2 times, a difference like this would come up "
        + `${studiesText(pValue)} (${pValueText(pValue)}).`;
}

/** How often the groups would explain at least this much of the differences when they do not matter. */
export function groupsChanceText(pValue: number): string {
    return `If the groups did not matter, a result like this would come up ${studiesText(pValue)} (${pValueText(pValue)}).`;
}

/** A part of a change of the share, for example "+1.8 of every 100 proteins". */
export function partText(part: number): string {
    if (Math.abs(part) < SMALLEST_SHARE) {
        return `${part === 0 ? "0" : "less than 0.01"} of every 100 proteins`;
    }
    return `${part > 0 ? "+" : "−"}${twoDigits(100 * Math.abs(part))} of every 100 proteins`;
}

/** The p-value after the correction for the number of tests, with the limit that a clear change must pass. */
export function correctionText(tests: string, correctedPValue: number): string {
    return `We tested ${tests} at once. Corrected for that, ${pValueText(correctedPValue)}. Clear means at most 0.05.`;
}

function studiesText(pValue: number): string {
    if (pValue < SMALLEST_P_VALUE) {
        return `in fewer than 1 of ${formatNumber(1 / SMALLEST_P_VALUE)} studies`;
    }
    if (pValue >= 0.995) {
        return "in nearly every study";
    }
    if (pValue >= 0.095) {
        return `in about ${Math.round(100 * pValue)} of 100 studies`;
    }
    return `in about 1 of ${formatNumber(Number((1 / pValue).toPrecision(2)))} studies`;
}

/** On one line, and with more digits when the value is so close to the limit of 0.05 that it would look the same. */
export function pValueText(pValue: number): string {
    if (pValue < SMALLEST_P_VALUE) {
        return `p\u00a0<\u00a0${SMALLEST_P_VALUE}`;
    }
    const isAtLimit = pValue !== 0.05 && Number(pValue.toPrecision(2)) === 0.05;
    return `p\u00a0=\u00a0${isAtLimit ? Number(pValue.toFixed(4)) : twoDigits(pValue)}`;
}

function twoDigits(value: number): string {
    const digits = Math.max(0, 1 - Math.floor(Math.log10(value)));
    return value.toFixed(digits);
}
