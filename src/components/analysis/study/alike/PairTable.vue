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
                :min-width="140 + 62 * samples.length"
            >
                <thead>
                    <tr>
                        <td class="pair-table__names" />
                        <th
                            v-for="{ id, name, second } of samples"
                            :key="id"
                            scope="col"
                        >
                            <span class="pair-table__sample">
                                <group-mark :second="second" />
                                <span :title="name">{{ name }}</span>
                            </span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="({ id, name, second }, i) of samples"
                        :key="id"
                    >
                        <th scope="row">
                            <span class="pair-table__sample">
                                <group-mark :second="second" />
                                <span :title="name">{{ name }}</span>
                            </span>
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
                            >{{ percentText(distance) }}</span>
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
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { pairsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import { percentText } from "@/logic/processors/study/ChangeWords";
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

const samples = computed(() => [
    ...study.firstSamples.map(({ id, name }) => ({ id, name, second: false })),
    ...study.secondSamples.map(({ id, name }) => ({ id, name, second: true }))
]);
const names = computed(() => sampleNames(study));

/** Not 0, because samples can all be the same. */
const largest = computed(() => d3.max(props.distances.flat()) || 1);
</script>

<style scoped>
.pair-table {
    padding-bottom: 8px;
}

.pair-table__names {
    width: 132px;
}

.pair-table__sample {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    color: var(--ui-text-strong);
}

thead .pair-table__sample {
    justify-content: center;
}

.pair-table__sample > span:last-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.pair-table__sample .group-mark {
    width: 12px;
    height: 12px;
    border-width: 2px;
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
