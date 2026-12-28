<template>
    <div
        class="sample-heatmap"
        tabindex="0"
        role="region"
        aria-label="Heatmap"
    >
        <table>
            <thead>
                <tr>
                    <td />
                    <th
                        v-for="({ id, name }, i) of samples"
                        :key="id"
                        scope="col"
                    >
                        <group-mark :second="i >= study.firstSamples.length" />
                        <span :title="name">{{ name }}</span>
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="{ id, name, isSpecies, shares } of rows"
                    :key="id"
                >
                    <th scope="row">
                        <component :is="isSpecies ? 'em' : 'span'">{{ name }}</component>
                    </th>
                    <td
                        v-for="(share, i) of shares"
                        :key="i"
                        :style="{ '--share': `${100 * share / highest}%` }"
                    >
                        {{ shareText(share) }}
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText } from "@/logic/processors/study/ChangeWords";
import useStudyStore from "@/store/StudyStore";

/** The share that every taxon has of every compared sample. The darker the cell, the larger the share. */
const props = defineProps<{
    rows: { id: NcbiId, name: string, isSpecies: boolean, shares: number[] }[];
}>();

const study = useStudyStore();

const samples = computed(() => [...study.firstSamples, ...study.secondSamples]);
const highest = computed(() => Math.max(...props.rows.flatMap(({ shares }) => shares)) || 1);
</script>

<style scoped>
.sample-heatmap {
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
    min-width: 72px;
    padding: 4px 6px;
    font-weight: 500;
    text-align: center;
    vertical-align: bottom;
    color: var(--ui-text-muted);
}

/* The width of a column does not follow from the name of its sample. */
.sample-heatmap thead th > span:last-child {
    display: block;
    width: 0;
    min-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.sample-heatmap thead :deep(.group-mark) {
    width: 12px;
    height: 12px;
    border-width: 2px;
}

.sample-heatmap tbody th {
    position: sticky;
    left: 0;
    width: 1%;
    padding-right: 12px;
    background: var(--ui-surface);
    font-weight: 500;
    text-align: left;
    white-space: nowrap;
}

.sample-heatmap tbody td {
    height: 32px;
    padding: 0 6px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ui-data) var(--share), var(--ui-surface-hover));
    text-align: center;
    color: var(--ui-on-data);
}
</style>
