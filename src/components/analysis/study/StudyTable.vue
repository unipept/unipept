<template>
    <div class="study-table">
        <div class="study-table__scroll">
            <table :style="{ minWidth: `${minWidth}px` }">
                <slot />
            </table>
        </div>
    </div>
</template>

<script setup lang="ts">
/** A table of a card. Every row has a table body of its own, with the row itself and, when it is open, its details. */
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
    padding: 0 8px;
    overflow-x: auto;
}

table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
}

:slotted(th),
:slotted(td) {
    padding: 9px 8px;
    font-size: 14px !important;
    font-weight: 400;
    line-height: 19px;
    vertical-align: top;
    text-align: left;
}

:slotted(thead th) {
    font-size: 13px !important;
    font-weight: 600;
    vertical-align: bottom;
    color: var(--ui-text-muted);
}

:slotted(tbody) {
    border-top: 1px solid var(--ui-border);
}

/* The details of the row above it. */
:slotted(tr + tr td) {
    padding: 0 8px 12px;
}
</style>
