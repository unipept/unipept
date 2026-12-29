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
            <card-legend groups />
            <study-table
                class="pair-table"
                :min-width="nameWidth + 54 * samples.length"
            >
                <thead>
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
                                class="pair-table__cell"
                                :style="{ '--part': `${Math.round(80 * distance / largest)}%` }"
                                :title="`${names[i]} and ${names[j]}`"
                            >{{ shareText(distance) }}</span>
                        </td>
                    </tr>
                </tbody>
            </study-table>
        </div>
    </report-card>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, useTemplateRef } from "vue";
import { sampleNames } from "@/components/analysis/study/sampleNames";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import SampleName from "@/components/analysis/study/SampleName.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { pairsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import useComparedSamples from "@/composables/study/useComparedSamples";
import { shareText } from "@/logic/processors/study/ChangeWords";
import type { StudyDifferences } from "@/logic/processors/study/SampleDifferences";
import useStudyStore from "@/store/StudyStore";

/** How much every two samples differ. */
const props = defineProps<{
    /** A row and a column for every sample, those of the first group first. */
    distances: number[][];
    /** What the samples are compared by. */
    by: keyof StudyDifferences;
}>();

const study = useStudyStore();
const figure = useTemplateRef("figure");

const samples = useComparedSamples();
const names = computed(() => sampleNames(study));
/** In pixels, with room for the longest name on one line. */
const nameWidth = computed(() => Math.max(140, 40 + 8 * Math.max(...samples.value.map(({ shortName }) => shortName.length))));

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
    background: color-mix(in srgb, var(--ui-data) var(--part), var(--ui-surface));
    text-align: center;
    color: var(--ui-text-strong);
}
</style>
