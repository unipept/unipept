<template>
    <div class="card-legend">
        <legend-group
            v-if="groups"
            title="Groups"
        >
            <li
                v-for="{ name, second } of names"
                :key="String(second)"
            >
                <group-mark :second="second" />
                {{ name }}
            </li>
        </legend-group>
        <legend-group
            v-if="colors.length > 0"
            :title="colorsTitle"
        >
            <li
                v-for="{ name, color, isSpecies } of colors"
                :key="name"
            >
                <color-mark
                    :color="color"
                    :class="{ 'card-legend__empty': !color }"
                />
                <taxon-name
                    :text="name"
                    :is-species="isSpecies"
                />
            </li>
        </legend-group>
        <legend-group
            v-if="changes"
            title="Change"
        >
            <li><change-mark more /> clearly more</li>
            <li><change-mark :more="false" /> clearly less</li>
        </legend-group>
        <slot />
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ColorMark from "@/components/analysis/study/ColorMark.vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import LegendGroup from "@/components/analysis/study/LegendGroup.vue";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import useStudyStore from "@/store/StudyStore";

/**
 * What the marks and colours of a card mean. It is always above them, with a line for every kind of mark. The slot can
 * add lines, each a LegendGroup.
 */
withDefaults(defineProps<{
    /** Whether there are marks of the two groups. */
    groups?: boolean;
    /** Without a colour, it is what an empty place means. */
    colors?: { name: string, color?: string, isSpecies?: boolean }[];
    colorsTitle?: string;
    /** Whether there are triangles of clear changes. */
    changes?: boolean;
}>(), {
    colors: () => [],
    colorsTitle: "Colours"
});

const study = useStudyStore();
const names = computed(() => [
    { name: study.firstGroup!.name, second: false }, { name: study.secondGroup!.name, second: true }
]);
</script>

<style scoped>
.card-legend {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 4px 18px;
    padding: 12px 16px 6px;
}

.card-legend__empty {
    border: 1px solid var(--ui-border-strong);
}

.card-legend .group-mark {
    width: 12px;
    height: 12px;
    border-width: 2px;
}
</style>
