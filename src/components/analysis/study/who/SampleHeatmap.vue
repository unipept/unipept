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
import SampleName from "@/components/analysis/study/SampleName.vue";
import useComparedSamples from "@/composables/study/useComparedSamples";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText } from "@/logic/processors/study/ChangeWords";

/** The share that every taxon has of every compared sample. The darker the cell, the larger the share. */
const props = defineProps<{
    rows: { id: NcbiId, name: string, isSpecies: boolean, shares: number[] }[];
}>();

const samples = useComparedSamples();
/** The names go up when one is longer than this, or when they do not fit beside each other. */
const FITTING_NAME = 10;
/** In pixels, for all names together. */
const FITTING_WIDTH = 800;
const isNarrow = computed(() => {
    const longest = Math.max(...samples.value.map(({ shortName }) => shortName.length));
    // A name also has a mark and room around it
    return longest > FITTING_NAME || samples.value.length * (32 + 7 * longest) > FITTING_WIDTH;
});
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
    background: color-mix(in srgb, var(--ui-data) var(--share), var(--ui-surface-hover));
    text-align: center;
    color: var(--ui-on-data);
}
</style>
