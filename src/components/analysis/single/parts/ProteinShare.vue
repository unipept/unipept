<template>
    <span class="protein-share">
        <span
            :class="['protein-share__bar', { 'protein-share__bar--large': large }]"
            aria-hidden="true"
        >
            <span
                class="protein-share__fill"
                :style="{ width: `${Math.min(1, total > 0 ? count / total : 0) * 100}%` }"
            />
        </span>
        <span class="protein-share__text">
            <slot />
        </span>
    </span>
</template>

<script setup lang="ts">
/**
 * A number of proteins as a bar, and the text of the slot beside it. The bar and the text are two cells of the grid of
 * the parent, so that the bars of all rows have the same length.
 */
defineProps<{
    count: number;
    /** The count of a full bar, such as all matched proteins or the count of the first row of a ranking. */
    total: number;
    /** A higher bar, for a bar that is the main content of its row. */
    large?: boolean;
}>();
</script>

<style scoped>
.protein-share {
    display: contents;
}

.protein-share__bar {
    display: block;
    height: 6px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--docs-surface-hover);
}

.protein-share__bar--large {
    height: 8px;
    border-radius: 4px;
}

.protein-share__fill {
    display: block;
    height: 100%;
    background: var(--docs-data);
}

.protein-share__text {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}
</style>
