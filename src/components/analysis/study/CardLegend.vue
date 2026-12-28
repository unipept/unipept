<template>
    <div class="card-legend">
        <ul>
            <template v-if="groups">
                <li
                    v-for="{ name, second } of names"
                    :key="String(second)"
                >
                    <group-mark :second="second" />
                    {{ name }}
                </li>
            </template>
            <li
                v-for="{ name, color, isSpecies } of colors"
                :key="name"
            >
                <span
                    class="card-legend__color"
                    :style="{ background: color }"
                />
                <component :is="isSpecies ? 'em' : 'span'">{{ name }}</component>
            </li>
            <li v-if="changes">
                <change-mark more />
                <change-mark :more="false" />
                {{ changes }}
            </li>
            <slot />
        </ul>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import useStudyStore from "@/store/StudyStore";

/** What the marks and colours of a card mean. It is always above them. The slot can add items, each in an li. */
withDefaults(defineProps<{
    /** Whether there are marks of the two groups. */
    groups?: boolean;
    colors?: { name: string, color: string, isSpecies?: boolean }[];
    /** What the triangles mean, when there are some. */
    changes?: string;
}>(), {
    colors: () => [],
    changes: undefined
});

const study = useStudyStore();
const names = computed(() => [
    { name: study.firstGroup!.name, second: false }, { name: study.secondGroup!.name, second: true }
]);
</script>

<style scoped>
.card-legend {
    padding: 12px 16px 4px;
}

.card-legend ul {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 18px;
    margin: 0;
    padding: 0 !important;
    list-style: none;
}

.card-legend li,
.card-legend :slotted(li) {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    line-height: 20px;
    color: var(--ui-text-muted);
}

.card-legend__color {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.card-legend .group-mark {
    width: 12px;
    height: 12px;
    border-width: 2px;
}
</style>
