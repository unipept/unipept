import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { TAXON_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";
import type { Microbe, MicrobePathways } from "./MicrobePathways";
import type { PathwayReason } from "./PathwayReasons";
import { addUp } from "./SampleRows";
import type { Study } from "./StudyAnalysis";
import type { SampleShares } from "./StudyParts";

/** The result of the test. Not there for something that is rare in both groups. */
type Change = Omit<AmountChange<unknown>, "key">;

/** The share that a pathway has of the protein of all microbes. */
export interface PathwayShare extends SampleShares {
    key: string;
    change?: Change;
}

/** The part of a pathway that one microbe makes: a species, or a taxon of another rank. It is a share of all microbes. */
export interface PathwayMaker {
    microbe: NcbiId;
    pathway: string;
    /** The average of each group. */
    averages: [number, number];
    change?: Change;
}

export interface PathwayMakers {
    /** The largest one first. */
    pathways: PathwayShare[];
    /** A higher rank also has the peptides of which no lower taxon is known. */
    perRank: Record<TaxonRank, PathwayMaker[]>;
}

/** Who makes every pathway. All taxa of a rank are tested together. */
export function pathwayMakers(
    { peptides, comparison, sharesOf, perPathway, changes, microbesOf, microbeOf }: MicrobePathways,
    higherTaxa: Study["higherTaxa"]
): PathwayMakers {
    const parts = [...perPathway].flatMap(([pathway, { places }]) => {
        const own = places.map(place => peptides[place]);
        const named = own.filter(({ species }) => species.length > 0);
        const unnamed = own.filter(({ species }) => species.length === 0);
        return [
            ...[...microbesOf(named)].map(([species, amounts]) =>
                ({ pathway, amounts, ...higherTaxa.get(species), ...microbeOf(species) })),
            ...unnamed.map(({ family, higherTaxa, amounts }) => ({ pathway, amounts, ...higherTaxa, species: 0, family }))
        ];
    });
    const makersOf = (rank: TaxonRank): PathwayMaker[] => {
        const makers = d3.flatRollup(
            parts.filter(({ [rank]: id }) => id),
            all => addUp(all[0].amounts.length, all.map(({ amounts }) => amounts)),
            ({ [rank]: id }) => id!,
            ({ pathway }) => pathway
        )
            .map(([microbe, pathway, amounts]) => ({ microbe, pathway, amounts, averages: sharesOf(amounts).averages }))
            // A species can also share a peptide with others while none of its own are in the compared samples
            .filter(({ averages }) => averages.some(share => share > 0));
        const tested = changesPerKey(comparison.changes(makers.map(({ amounts }, place) => [place, amounts])));
        return makers.map(({ microbe, pathway, averages }, place) =>
            ({ microbe, pathway, averages, change: tested.get(place) }));
    };
    const changeOf = changesPerKey(changes);
    return {
        pathways: [...perPathway]
            .map(([key, { amounts }]) => ({ key, ...sharesOf(amounts), change: changeOf.get(key) }))
            .sort((a, b) => Math.max(...b.averages) - Math.max(...a.averages)),
        perRank: Object.fromEntries(TAXON_RANKS.map(rank => [rank, makersOf(rank)])) as PathwayMakers["perRank"]
    };
}

const changesPerKey = <K>(changes: AmountChange<K>[]): Map<K, Change> =>
    new Map(changes.map(({ key, ...change }) => [key, change]));

/** The microbe that makes the largest part of what was added, or that made the largest part of what was lost. */
export interface MainMaker extends Microbe {
    /** Its part of all that was added, or of all that was lost. */
    part: number;
}

/**
 * Who is behind the largest part of the changes of some pathways: a species, or the unknown species of a family. What a
 * microbe makes more in one pathway counts as added, also when the pathway as a whole shrinks.
 */
export function mainMakers(
    reasons: Pick<PathwayReason, "contributions" | "unknown">[]
): { added?: MainMaker, lost?: MainMaker } {
    const differences = reasons.flatMap(({ contributions, unknown }) => [
        ...contributions.map(({ number, making, ...microbe }) => ({ ...microbe, difference: number + making })),
        { species: undefined, family: 0, difference: unknown }
    ]);
    const largestOf = (sign: 1 | -1): MainMaker | undefined => {
        const ofDirection = differences.filter(({ difference }) => sign * difference > 0);
        const all = d3.sum(ofDirection, ({ difference }) => difference);
        const parts = d3.flatRollup(
            ofDirection.filter(({ species, family }) => species ?? family),
            own => d3.sum(own, ({ difference }) => difference) / all,
            ({ species }) => species, ({ family }) => family
        );
        const largest = d3.greatest(parts, ([, , part]) => part);
        return largest && { species: largest[0], family: largest[1], part: largest[2] };
    };
    return { added: largestOf(1), lost: largestOf(-1) };
}
