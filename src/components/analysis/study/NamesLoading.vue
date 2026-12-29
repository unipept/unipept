<template>
    <v-progress-linear
        v-if="bar"
        indeterminate
        color="primary"
        aria-label="Looking up the names"
    />
    <span
        v-else
        role="status"
        class="names-loading"
    >Looking up the names…</span>
</template>

<script setup lang="ts">
/** What a page shows while it looks up the names of taxa or functions. */
defineProps<{
    /** A line at the top of a card, instead of a text. */
    bar?: boolean;
}>();
</script>

<style scoped>
.names-loading {
    display: block;
}
</style>
