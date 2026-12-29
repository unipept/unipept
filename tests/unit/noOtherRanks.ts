import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { OtherRank, RankAmounts } from "@/logic/processors/taxonomic/RankAmounts";
import type { Study } from "@/logic/processors/study/StudyAnalysis";

const perRank = <T>(create: () => T) => Object.fromEntries(OTHER_RANKS.map(rank => [rank, create()])) as Record<OtherRank, T>;

/** The amounts per genus, order, class, phylum and domain of a study that is not about them. */
export const noOtherRanks = (): RankAmounts =>
    ({ ...perRank(() => new Map<number, Float64Array>()), domain: new Map() });
/** A study in which nothing is found. */
export const emptyStudy = (samples = 0): Study => ({
    peptides: [], nearMisses: new Map(), species: new Map(), families: new Map(), otherRanks: noOtherRanks(),
    otherRanksOfAll: noOtherRanks(), higherTaxa: new Map(), ownPeptides: new Map(), animalsAndPlants: new Set(),
    totals: new Float64Array(samples), measured: new Float64Array(samples), microbes: new Float64Array(samples)
});
/** Its changes. */
export const noOtherChanges = () => perRank(() => ({ changes: [], nextToMiddle: [] }));
