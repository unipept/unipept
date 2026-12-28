<template>
    <div class="detail-columns">
        <slot />
    </div>
</template>

<script setup lang="ts">
/** The details of one row of a table. Each part is a DetailBlock, next to each other when they fit. */
</script>

<style scoped>
/* The table can be wider than the card, but the details stay in view. */
.detail-columns {
    position: sticky;
    left: 8px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    max-width: calc(100cqi - 32px);
    padding: 12px;
    border-radius: 6px;
    background: var(--ui-surface-hover);
}

.detail-columns > :slotted(*) {
    flex: 1 1 215px;
    min-width: 0;
}

/* A list needs more room for its names. */
.detail-columns > :slotted(:has(.share-list)) {
    flex-basis: 290px;
}

/* Four blocks are two by two, not three and one. */
.detail-columns:has(> :nth-child(4):last-child) > :slotted(*) {
    flex-basis: max(240px, 40%);
}
</style>
