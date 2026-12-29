<template>
    <div class="study-table">
        <faded-scroll class="study-table__scroll">
            <table :style="{ minWidth: `${minWidth}px` }">
                <slot />
            </table>
        </faded-scroll>
    </div>
</template>

<script setup lang="ts">
import FadedScroll from "@/components/shared/FadedScroll.vue";

/** A table of a card. Every row with details is a DetailsRow, which has a table body of its own. */
defineProps<{
    /** Below this width, in pixels, the table scrolls. */
    minWidth: number;
}>();
</script>

<style scoped>
.study-table {
    container-type: inline-size;
}

.study-table__scroll {
    /* So that text for a screen reader scrolls along, and does not make the page wider. */
    position: relative;
    padding: 0 8px;
}

table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
}

:deep(th),
:deep(td) {
    padding: 9px 8px;
    font-size: 14px !important;
    font-weight: 400;
    line-height: 19px;
    vertical-align: top;
    text-align: left;
}

:deep(thead th) {
    font-size: 13px !important;
    font-weight: 600;
    vertical-align: bottom;
    color: var(--ui-text-muted);
}

:deep(tbody) {
    border-top: 1px solid var(--ui-border);
}

/* The name of a row, and a short second line below it. */
:deep(.study-table__name) {
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

:deep(.study-table__note) {
    display: block;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

/* The column of the arrows that open the details. */
:deep(thead td:last-child) {
    width: 44px;
}

/* A row with its details open. They have one background together. */
:deep(.study-table__open) {
    background: var(--ui-surface-hover);
}

:deep(td .detail-columns) {
    padding: 6px 0 10px;
}
</style>
