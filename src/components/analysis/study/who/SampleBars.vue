<template>
    <div class="sample-bars">
        <div
            v-for="{ id, name, second, segments } of bars"
            :key="id"
            class="sample-bars__row"
        >
            <span class="sample-bars__name">
                <group-mark :second="second" />
                <span :title="name">{{ name }}</span>
            </span>
            <div
                class="sample-bars__bar"
                role="img"
                :aria-label="`${name}: ${segments.map(({ text }) => text).join(', ')}`"
            >
                <span
                    v-for="segment of segments"
                    :key="segment.text"
                    :style="{ flexGrow: segment.share, background: segment.color }"
                    @mouseenter="hovered = { element: $event.currentTarget as HTMLElement, text: segment.text }"
                    @mouseleave="hovered = undefined"
                />
            </div>
        </div>
        <v-tooltip
            v-if="hovered"
            :key="hovered.text"
            :model-value="true"
            :target="hovered.element"
            :text="hovered.text"
            :open-on-hover="false"
            location="top"
        />
        <div
            v-if="rest.length > 0"
            class="sample-bars__legend"
        >
            <span
                v-for="{ name, color } of rest"
                :key="name"
            >
                <span :style="{ background: color }" />
                {{ name }}
            </span>
        </div>
    </div>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, ref } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import { OTHER_COLOR, UNKNOWN_COLOR } from "@/components/analysis/study/taxonColors";
import { RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon, TaxonRank } from "@/components/analysis/study/who/ShownTaxon";
import { shareText } from "@/logic/processors/study/ChangeWords";
import type { SampleShares } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/**
 * One bar for every compared sample, or for every group, with the species that it is made of, or the taxa
 * of another rank. All microbes together are the whole bar.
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

const rows = computed(() => props.perGroup
    ? [study.firstGroup!, study.secondGroup!].map(({ id, name }, i) => ({ id, name, second: i === 1 }))
    : [...study.firstSamples, ...study.secondSamples].map(({ id, name }, i) =>
        ({ id, name, second: i >= study.firstSamples.length })));

/** The parts of the bars, from left to right, with the share in each bar. */
const layers = computed(() => {
    const sharesOf = ({ first, second, averages }: SampleShares) => props.perGroup ? averages : [...first, ...second];
    const microbes = sharesOf(study.parts!.microbes);
    const { one, many } = RANK_NAMES[props.rank];
    const others = props.taxa.slice(props.colored).map(sharesOf);
    const all = props.taxa.map(sharesOf);
    const addedUp = (shares: number[][]) => microbes.map((_, i) => d3.sum(shares, ofTaxon => ofTaxon[i]));
    return [
        ...props.taxa.slice(0, props.colored)
            .map(one => ({ name: one.name, color: one.color, shares: sharesOf(one), isRest: false })),
        { name: `Other ${many}`, color: OTHER_COLOR, shares: addedUp(others), isRest: true },
        {
            name: `${one[0].toUpperCase()}${one.slice(1)} unknown`,
            color: UNKNOWN_COLOR,
            shares: addedUp(all).map((share, i) => microbes[i] > 0 ? Math.max(0, 1 - share) : 0),
            isRest: true
        }
    ];
});

const bars = computed(() => rows.value.map((row, i) => ({
    ...row,
    // A part that is too small to see makes room for the gap beside it
    segments: layers.value
        .filter(({ shares }) => shares[i] >= 0.0005)
        .map(({ name, color, shares }) => ({ text: `${name} ${shareText(shares[i])}`, color, share: shares[i] }))
})));

/** The parts that are not in the table below the bars. */
const rest = computed(() => layers.value.filter(({ shares, isRest }) => isRest && Math.max(...shares) >= 0.0005));

const hovered = ref<{ element: HTMLElement, text: string }>();
</script>

<style scoped>
.sample-bars {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 16px 16px 12px;
}

.sample-bars__row {
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    min-height: 32px;
}

.sample-bars__name {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    font-size: 14px;
}

.sample-bars__name > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sample-bars__name :deep(.group-mark) {
    width: 12px;
    height: 12px;
    border-width: 2px;
}

.sample-bars__bar {
    display: flex;
    gap: 2px;
    height: 20px;
    overflow: hidden;
    border-radius: 4px;
}

.sample-bars__bar > span {
    flex-basis: 0;
    min-width: 1px;
}

.sample-bars__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 20px;
    margin-left: 144px;
    font-size: 13px;
    color: var(--ui-text-muted);
}

.sample-bars__legend > span {
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.sample-bars__legend > span > span {
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

@container (max-width: 520px) {
    .sample-bars__row {
        grid-template-columns: 84px minmax(0, 1fr);
    }

    .sample-bars__legend {
        margin-left: 0;
    }
}
</style>
