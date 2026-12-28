<template>
    <div class="group-species">
        <sample-bars
            :taxa="species"
            rank="species"
            :colored="COLORS"
            per-group
        />
        <ul>
            <li
                v-for="{ id, name, color, averages } of species.slice(0, NAMED)"
                :key="id"
            >
                <span :style="{ background: color }" />
                <em>{{ shortName(name) }}</em>
                <span>{{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}</span>
            </li>
        </ul>
    </div>
</template>

<script setup lang="ts">
import { COLORS } from "@/components/analysis/study/taxonColors";
import SampleBars from "@/components/analysis/study/who/SampleBars.vue";
import type { ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import { shareText, shortName } from "@/logic/processors/study/ChangeWords";

/** The species that each group is made of, with the shares of the largest ones. */
defineProps<{
    /** The largest one first. */
    species: ShownSpecies[];
}>();

/** The number of species with their shares. */
const NAMED = 6;
</script>

<style scoped>
.group-species {
    container-type: inline-size;
}

.group-species .sample-bars {
    padding: 0;
}

/* Room for the name of a group. */
.group-species :deep(.sample-bars__row) {
    grid-template-columns: 110px minmax(0, 1fr);
}

.group-species ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 4px 20px;
    margin: 12px 0 0;
    padding: 0 !important;
    list-style: none;
}

.group-species li {
    display: grid;
    grid-template-columns: 12px minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    line-height: 22px;
}

.group-species li > span:first-child {
    height: 12px;
    border-radius: 3px;
}

.group-species em {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.group-species li > span:last-child {
    white-space: nowrap;
}
</style>
