<template>
    <report-card
        id="every-pair"
        title="All pairs"
        result="The darker, the more different. Look for a sample that is unlike its own group"
        :view="by"
    >
        <template #actions>
            <figure-download
                key="download"
                :figure="() => figure"
                :name="`sample_pairs_${by}`"
            />
            <table-download
                key="table"
                :table="() => pairsTable(distances, study)"
                :name="`sample_pairs_${by}`"
            />
        </template>
        <div ref="figure">
            <card-legend groups>
                <legend-scale
                    v-if="isCompact"
                    :highest="largest"
                    :darkest="DARKEST"
                />
            </card-legend>
            <study-table
                :class="['pair-table', { 'pair-table--compact': isCompact }]"
                :min-width="nameWidth + (isCompact ? 18 : 54) * samples.length"
            >
                <thead class="ui-sticky-head">
                    <tr>
                        <td
                            class="ui-sticky-cell"
                            :style="{ width: `min(${nameWidth}px, 45cqi)` }"
                        />
                        <th
                            v-for="sample of samples"
                            :key="sample.id"
                            scope="col"
                        >
                            <sample-name
                                :sample="sample"
                                upright
                            />
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="(sample, i) of samples"
                        :key="sample.id"
                    >
                        <th
                            scope="row"
                            class="ui-sticky-cell"
                        >
                            <sample-name :sample="sample" />
                        </th>
                        <td
                            v-for="(distance, j) of distances[i]"
                            :key="j"
                        >
                            <span
                                v-if="i !== j"
                                class="pair-table__cell ui-shade"
                                :style="{ '--part': `${Math.round(DARKEST * distance / largest)}%` }"
                                :title="isCompact ? undefined : `${names[i]} and ${names[j]}`"
                                v-on="isCompact ? pointing(`${names[i]} and ${names[j]}: ${shareText(distance)}`) : {}"
                            >
                                <span :class="{ 'd-sr-only': isCompact }">{{ shareText(distance) }}</span>
                            </span>
                        </td>
                    </tr>
                </tbody>
            </study-table>
        </div>
        <hover-text :hovered="hovered" />
    </report-card>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, useTemplateRef, watch } from "vue";
import { sampleNames } from "@/components/analysis/study/sampleNames";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import HoverText from "@/components/analysis/study/HoverText.vue";
import LegendScale from "@/components/analysis/study/LegendScale.vue";
import SampleName from "@/components/analysis/study/SampleName.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { pairsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import useComparedSamples, { MANY_SAMPLES } from "@/composables/study/useComparedSamples";
import useHovered from "@/composables/study/useHovered";
import { shareText } from "@/logic/processors/study/ChangeWords";
import type { StudyDifferences } from "@/logic/processors/study/SampleDifferences";
import useStudyStore from "@/store/StudyStore";

/** How much every two samples differ. With many samples the cells are small, and pointing at one shows its number. */
const props = defineProps<{
    /** A row and a column for every sample, those of the first group first. */
    distances: number[][];
    /** What the samples are compared by. */
    by: keyof StudyDifferences;
}>();

const study = useStudyStore();
const figure = useTemplateRef("figure");

const samples = useComparedSamples();
const { hovered, pointing } = useHovered();
// The table fades out while the next one comes
watch(() => props.by, () => hovered.value = undefined);
const isCompact = computed(() => samples.value.length > MANY_SAMPLES);
const names = computed(() => sampleNames(study));
/** In pixels, with room for the longest name on one line. */
const nameWidth = computed(() => Math.max(140, 40 + 8 * Math.max(...samples.value.map(({ shortName }) => shortName.length))));

/** The part of the full colour that the largest difference has, in percent, so that its number is easy to read. */
const DARKEST = 80;
/** Not 0, because samples can all be the same. */
const largest = computed(() => d3.max(props.distances.flat()) || 1);
</script>

<style scoped>
.pair-table {
    padding-bottom: 8px;
}

.pair-table .sample-name {
    color: var(--ui-text-strong);
}

.pair-table :deep(.study-table__scroll) {
    max-height: var(--ui-figure-max-height);
}

.is-whole-figure .pair-table :deep(.study-table__scroll) {
    max-height: none;
}

/* In a low window, the names above the columns would take most of the table. */
@media (min-height: 500px) {
    thead {
        position: sticky;
        top: 0;
        z-index: 1;
        background: var(--ui-surface);
    }
}

thead th {
    vertical-align: bottom;
}

tbody :is(th, td) {
    padding: 2px !important;
    vertical-align: middle;
}

tbody th {
    padding-left: 8px !important;
    font-weight: 500;
}

.pair-table__cell {
    display: block;
    padding: 11px 2px;
    border-radius: 4px;
    text-align: center;
    color: var(--ui-text-strong);
}

.pair-table--compact thead th {
    padding: 4px 0 !important;
}

.pair-table--compact tbody :is(th, td) {
    padding: 1px !important;
    font-size: 12px !important;
    line-height: 16px;
}

.pair-table--compact tbody th {
    padding-left: 8px !important;
}

.pair-table--compact .pair-table__cell {
    height: 16px;
    padding: 0;
    border-radius: 2px;
}
</style>
