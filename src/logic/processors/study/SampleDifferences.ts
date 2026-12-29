import * as d3 from "d3";
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import { groupsTest } from "@/logic/processors/comparison/GroupsTest";
import type { GroupsTest } from "@/logic/processors/comparison/GroupsTest";
import { median } from "@/logic/processors/comparison/Statistics";
import type { MicrobePathways } from "./MicrobePathways";

/** How much the compared samples differ in one respect. */
export interface SampleDifferences extends GroupsTest {
    /**
     * The part that every two samples do not have in common, from 0 to 1. The samples of the first group come first,
     * and those of the second group after them.
     */
    distances: number[][];
}

/** How alike the samples are. */
export interface StudyDifferences {
    /** By their species. A species that is not known counts as one species of its family. */
    species?: SampleDifferences;
    /** Not there when no pathway is known. */
    pathways?: SampleDifferences;
}

/** @param first the places of the samples of the first group in the amounts */
export function studyDifferences(community: MicrobePathways, first: number[], second: number[]): StudyDifferences {
    const { peptides, perPathway, microbesOf } = community;
    const microbes = [...microbesOf(peptides)].filter(([microbe]) => microbe !== 0).map(([, amounts]) => amounts);
    return {
        species: sampleDifferences(microbes, first, second),
        pathways: sampleDifferences([...perPathway.values()].map(({ amounts }) => amounts), first, second)
    };
}

/**
 * The difference between every two samples: the part of their protein that they do not have in common (Bray and Curtis).
 * All rows together are 1 in every sample.
 *
 * @param rows the amounts of something in every sample
 * @returns nothing when a sample has none of it
 */
export function sampleDifferences(
    rows: Float64Array[], first: number[], second: number[]
): SampleDifferences | undefined {
    const profiles = [...first, ...second].map(sample => {
        const total = d3.sum(rows, row => row[sample]);
        return rows.map(row => row[sample] / total);
    });
    if (profiles.length === 0 || rows.length === 0 || profiles.some(profile => Number.isNaN(profile[0]))) {
        return undefined;
    }
    const distances = profiles.map(one => profiles.map(other =>
        d3.sum(one, (share, i) => Math.abs(share - other[i])) / 2));
    return { distances, ...groupsTest(distances, first.length) };
}

/** Two samples, with their places in the list of all compared samples. */
export interface SamplePair {
    samples: [number, number];
    distance: number;
}

export interface PairsOfSamples {
    pairs: SamplePair[];
    /** The distance in the middle. */
    middle: number;
}

export interface PairsPerKind {
    same: PairsOfSamples;
    different: PairsOfSamples;
    /** Whether the groups differ more than the samples within a group, and more than by chance. */
    isClear: boolean;
    /** Whether groups that do not matter can also differ as much. */
    isChance: boolean;
}

/** The pairs of samples of the same group, and those of different groups. */
export function pairsOfSamples({ distances, pValue }: SampleDifferences, sizeOfFirst: number): PairsPerKind {
    const places = d3.range(distances.length);
    const pairs = d3.cross(places, places)
        .filter(([a, b]) => a < b)
        .map(([a, b]): SamplePair => ({ samples: [a, b], distance: distances[a][b] }));
    const [same, different] = [true, false].map((isSame): PairsOfSamples => {
        const own = pairs.filter(({ samples: [a, b] }) => (a < sizeOfFirst) === (b < sizeOfFirst) === isSame);
        return { pairs: own, middle: median(own.map(({ distance }) => distance)) };
    });
    const isChance = pValue > ERROR_RATE;
    return { same, different, isClear: !isChance && different.middle > same.middle, isChance };
}

/**
 * The pairs by species and by pathways, as far as these are known. There are none for two groups of one sample, because
 * nobody can tell then how much the samples within a group differ.
 */
export function pairsOfStudy(
    { species, pathways }: StudyDifferences, sizeOfFirst: number
): Partial<Record<keyof StudyDifferences, PairsPerKind>> {
    if ([species, pathways].some(differences => differences && differences.distances.length < 3)) {
        return {};
    }
    return {
        ...species && { species: pairsOfSamples(species, sizeOfFirst) },
        ...pathways && { pathways: pairsOfSamples(pathways, sizeOfFirst) }
    };
}
