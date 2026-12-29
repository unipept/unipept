<template>
    <card-legend groups>
        <legend-scale
            v-if="isCompact"
            :highest="highest"
        />
    </card-legend>
    <div :class="['sample-heatmap', { 'sample-heatmap--compact': isCompact }]">
        <!-- Beside the box that scrolls, so that the names stay in their place. A screen reader has them in the table. -->
        <div
            class="sample-heatmap__names"
            aria-hidden="true"
        >
            <div
                v-for="{ id, name, isSpecies } of rows"
                :key="id"
                class="sample-heatmap__name"
            >
                <taxon-name
                    :title="name"
                    :text="name"
                    :is-species="isSpecies"
                />
            </div>
        </div>
        <faded-scroll
            class="sample-heatmap__cells"
            role="region"
            aria-label="Heatmap"
        >
            <table>
                <thead>
                    <tr>
                        <td />
                        <th
                            v-for="sample of samples"
                            :key="sample.id"
                            scope="col"
                        >
                            <sample-name
                                :sample="sample"
                                :upright="isNarrow"
                            />
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="{ id, name, shares } of rows"
                        :key="id"
                    >
                        <th scope="row">
                            <span class="d-sr-only">{{ name }}</span>
                        </th>
                        <td
                            v-for="(share, i) of shares"
                            :key="i"
                            class="ui-shade"
                            :style="{ '--part': `${100 * share / highest}%` }"
                            v-on="isCompact ? pointing(`${name} in ${samples[i].name}: ${shareText(share)}`) : {}"
                        >
                            <span :class="{ 'd-sr-only': isCompact }">{{ shareText(share) }}</span>
                        </td>
                    </tr>
                </tbody>
            </table>
        </faded-scroll>
        <hover-text :hovered="hovered" />
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import HoverText from "@/components/analysis/study/HoverText.vue";
import LegendScale from "@/components/analysis/study/LegendScale.vue";
import SampleName from "@/components/analysis/study/SampleName.vue";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import FadedScroll from "@/components/shared/FadedScroll.vue";
import useComparedSamples, { MANY_SAMPLES } from "@/composables/study/useComparedSamples";
import useHovered from "@/composables/study/useHovered";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText } from "@/logic/processors/study/ChangeWords";

/**
 * The share that every taxon has of every compared sample. The darker the cell, the larger the share. With many samples
 * the cells are small, and pointing at one shows its share.
 */
const props = defineProps<{
    rows: { id: NcbiId, name: string, isSpecies: boolean, shares: number[] }[];
}>();

const samples = useComparedSamples();
const { hovered, pointing } = useHovered();
const isCompact = computed(() => samples.value.length > MANY_SAMPLES);
/** With more samples or longer names than this, the columns are narrow and the names go up. */
const FITTING_SAMPLES = 8;
const FITTING_NAME = 10;
const isNarrow = computed(() => samples.value.length > FITTING_SAMPLES
    || samples.value.some(({ shortName }) => shortName.length > FITTING_NAME));
const highest = computed(() => Math.max(...props.rows.flatMap(({ shares }) => shares)) || 1);
</script>

<style scoped>
/* The rows of the names and of the cells have the same height, and line up at the bottom. */
.sample-heatmap {
    --row: 32px;
    --space: 2px;
    --lines: 1;
    display: flex;
    align-items: flex-end;
    padding: 12px 0 12px 16px;
}

.sample-heatmap__names {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space);
    max-width: min(45%, 240px);
    padding: 0 10px var(--space) 0;
}

/* The image has room for whole names. */
.is-whole-figure .sample-heatmap__names {
    max-width: none;
}

.sample-heatmap__name {
    display: flex;
    align-items: center;
    height: var(--row);
}

.sample-heatmap__name > * {
    display: -webkit-box;
    overflow: hidden;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.15;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--lines);
}

.sample-heatmap__cells {
    /* So that text for a screen reader scrolls along, and does not make the page wider. */
    position: relative;
    flex: 1;
    min-width: 0;
    padding-right: 16px;
}

.sample-heatmap table {
    width: 100%;
    border-spacing: var(--space);
}

.sample-heatmap :is(th, td) {
    font-size: 13px !important;
    line-height: 18px;
}

.sample-heatmap thead th {
    min-width: 48px;
    padding: 4px 6px;
    font-weight: 500;
    text-align: center;
    vertical-align: bottom;
    color: var(--ui-text-muted);
}

.sample-heatmap :is(thead td, tbody th) {
    width: 0;
    padding: 0;
}

.sample-heatmap tbody td {
    height: var(--row);
    padding: 0 6px;
    border-radius: 3px;
    line-height: 1;
    text-align: center;
    color: var(--ui-on-data);
}

.sample-heatmap--compact {
    --row: 22px;
    --space: 1px;
}

.sample-heatmap--compact thead th {
    min-width: 14px;
    padding: 4px 0;
}

.sample-heatmap--compact .sample-name :deep(.sample-name__text) {
    font-size: 12px;
    line-height: 14px;
}

.sample-heatmap--compact tbody td {
    padding: 0;
    border-radius: 2px;
}

/* On a phone, a row has room for a name of two lines, which leaves more room for the cells. */
@container (max-width: 520px) {
    .sample-heatmap {
        --row: 32px;
        --lines: 2;
    }

    .sample-heatmap thead :deep(.sample-name__text) {
        white-space: nowrap;
    }
}
</style>
