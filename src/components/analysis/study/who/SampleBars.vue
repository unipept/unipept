<template>
    <stacked-bars
        :layers="layers"
        :per-group="perGroup"
        :title="RANK_NAMES[rank].many.replace(/^./, first => first.toUpperCase())"
    />
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import { OTHER_COLOR, UNKNOWN_COLOR } from "@/components/analysis/study/taxonColors";
import { RANK_NAMES, rankTitle } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import StackedBars from "@/components/analysis/study/who/StackedBars.vue";
import type { BarLayer } from "@/components/analysis/study/who/StackedBars.vue";
import type { SampleShares } from "@/logic/processors/study/StudyParts";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";
import useStudyStore from "@/store/StudyStore";

/**
 * One bar for every compared sample, or for every group, with the species that it is made of, or the taxa of another
 * rank. All microbes together are the whole bar.
 */
const props = defineProps<{
    /** All taxa of the rank, the largest one first. */
    taxa: ShownTaxon[];
    rank: TaxonRank;
    /** How many of them have a colour of their own. */
    colored: number;
    /** One bar with the average of every group. */
    perGroup?: boolean;
}>();

const study = useStudyStore();

const layers = computed((): BarLayer[] => {
    const sharesOf = ({ first, second, averages }: SampleShares) => props.perGroup ? averages : [...first, ...second];
    const microbes = sharesOf(study.parts!.microbes);
    const { many } = RANK_NAMES[props.rank];
    const others = props.taxa.slice(props.colored).map(sharesOf);
    const all = props.taxa.map(sharesOf);
    const addedUp = (shares: number[][]) => microbes.map((_, i) => d3.sum(shares, ofTaxon => ofTaxon[i]));
    return [
        ...props.taxa.slice(0, props.colored)
            .map(taxon => ({
                name: taxon.name,
                color: taxon.color!,
                shares: sharesOf(taxon),
                isSpecies: props.rank === "species",
                // Above the bars of the groups is a list with their shares
                isNamedElsewhere: props.perGroup
            })),
        { name: `Other ${many}`, color: OTHER_COLOR, shares: addedUp(others) },
        {
            name: `${rankTitle(props.rank)} unknown`,
            color: UNKNOWN_COLOR,
            shares: addedUp(all).map((share, i) => microbes[i] > 0 ? Math.max(0, 1 - share) : 0)
        }
    ];
});
</script>
