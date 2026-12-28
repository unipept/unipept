<template>
    <div class="detail-columns">
        <slot />
    </div>
</template>

<script setup lang="ts">
/** The details of one row of a table: blocks with a small title and some text, next to each other when they fit. */
</script>

<style scoped>
/* The table can be wider than the card, but the details stay in view. */
.detail-columns {
    position: sticky;
    left: 8px;
    max-width: calc(100cqi - 32px);
    display: flex;
    flex-wrap: wrap;
    gap: 14px 36px;
    padding: 12px 14px 14px;
    border-radius: 6px;
    background: var(--ui-surface-hover);
}

.detail-columns > :slotted(div) {
    flex: 1 1 240px;
    min-width: 0;
}

.detail-columns :deep(h3) {
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    color: var(--ui-text-strong);
}

.detail-columns :deep(p) {
    margin: 2px 0 0 !important;
    font-size: 14px;
    line-height: 21px;
    text-wrap: pretty;
}
</style>
