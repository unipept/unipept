<template>
    <svg
        :class="['change-mark', more ? 'change-mark--more' : 'change-mark--less']"
        width="11"
        height="11"
        viewBox="0 0 12 12"
        aria-hidden="true"
    >
        <path :d="more ? 'M6 1 L12 11 L0 11 Z' : 'M6 11 L0 1 L12 1 Z'" />
    </svg>
</template>

<script setup lang="ts">
/** The mark of a clear change: a triangle that points up when the second group has more. */
defineProps<{
    more: boolean;
}>();
</script>

<style scoped>
.change-mark {
    flex: none;
}

.change-mark--more {
    fill: var(--ui-more);
}

.change-mark--less {
    fill: var(--ui-less);
}
</style>
