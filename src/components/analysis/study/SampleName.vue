<template>
    <span :class="['sample-name', { 'sample-name--upright': upright }]">
        <group-mark :second="sample.second" />
        <span
            class="sample-name__text"
            :title="sample.name"
        >{{ sample.shortName }}</span>
    </span>
</template>

<script setup lang="ts">
import GroupMark from "@/components/analysis/study/GroupMark.vue";

/** The name of a sample, or of a group, in a figure, with the mark of its group. */
defineProps<{
    /** Pointing at the short name shows the whole one. */
    sample: { name: string, shortName: string, second: boolean };
    /** The name goes from the bottom to the top, above a narrow column. */
    upright?: boolean;
}>();
</script>

<style scoped>
.sample-name {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.sample-name__text {
    overflow-wrap: anywhere;
}

.sample-name--upright {
    flex-direction: column-reverse;
}

.sample-name--upright .sample-name__text {
    line-height: 20px;
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    white-space: nowrap;
}

.sample-name :deep(.group-mark) {
    width: 12px;
    height: 12px;
    border-width: 2px;
}
</style>
