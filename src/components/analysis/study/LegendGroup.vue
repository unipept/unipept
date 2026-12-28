<template>
    <div class="legend-group">
        <span class="legend-group__title">{{ title }}</span>
        <ul>
            <slot />
        </ul>
    </div>
</template>

<script setup lang="ts">
/** One line of the legend of a card, with marks of the same kind. Every mark is an li with its meaning. */
defineProps<{
    /** What the marks are about. It is only visible when the legend has more than one line. */
    title: string;
}>();
</script>

<style scoped>
.legend-group {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: subgrid;
    font-size: 13px;
    line-height: 20px;
}

.legend-group__title {
    font-weight: 600;
    color: var(--ui-text-strong);
}

.legend-group:only-child > .legend-group__title {
    display: none;
}

.legend-group ul {
    grid-column: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 18px;
    margin: 0;
    padding: 0 !important;
    list-style: none;
}

.legend-group:only-child > ul {
    grid-column: 1 / -1;
}

.legend-group :slotted(li) {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    line-height: 20px;
    color: var(--ui-text-muted);
}
</style>
