<template>
    <card-legend groups>
        <legend-scale
            v-if="isCompact"
            :highest="highest"
        />
    </card-legend>
    <div
        :class="['sample-heatmap', { 'sample-heatmap--compact': isCompact }]"
        tabindex="0"
        role="region"
        aria-label="Heatmap"
    >
        <table>
            <thead>
                <tr>
                    <td class="ui-sticky-cell" />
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
                    v-for="{ id, name, isSpecies, shares } of rows"
                    :key="id"
                >
                    <th
                        scope="row"
                        class="ui-sticky-cell"
                    >
                        <taxon-name
                            :text="name"
                            :is-species="isSpecies"
                        />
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
.sample-heatmap {
    /* So that text for a screen reader scrolls along, and does not make the page wider. */
    position: relative;
    padding: 12px 16px;
    overflow-x: auto;
}

.sample-heatmap table {
    width: 100%;
    border-spacing: 2px;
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

.sample-heatmap tbody th {
    width: 1%;
    padding-right: 12px;
    font-weight: 500;
    text-align: left;
    white-space: nowrap;
}

.sample-heatmap tbody td {
    height: 32px;
    padding: 0 6px;
    border-radius: 3px;
    text-align: center;
    color: var(--ui-on-data);
}

.sample-heatmap--compact table {
    border-spacing: 1px;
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
    height: 22px;
    padding: 0;
    border-radius: 2px;
}

/* The names stay in view, so they leave room for the cells. */
@container (max-width: 520px) {
    .sample-heatmap tbody th {
        min-width: 100px;
        overflow-wrap: anywhere;
        white-space: normal;
    }
}
</style>
