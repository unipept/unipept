import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { OtherRank } from "@/logic/processors/taxonomic/RankAmounts";

const perRank = <T>(create: () => T) => Object.fromEntries(OTHER_RANKS.map(rank => [rank, create()])) as Record<OtherRank, T>;

/** The amounts per genus, order, class and phylum of a study that is not about them. */
export const noOtherRanks = () => perRank(() => new Map<number, Float64Array>());
/** Its changes. */
export const noOtherChanges = () => perRank(() => ({ changes: [], nextToMiddle: [] }));
