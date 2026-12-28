<template>
    <svg
        class="bar-mark"
        width="18"
        height="13"
        viewBox="0 0 18 13"
        aria-hidden="true"
    >
        <rect
            v-for="isLower of [false, true]"
            :key="String(isLower)"
            :y="isLower ? 7 : 0"
            width="18"
            height="6"
            rx="1.5"
            :class="{ 'bar-mark__meant': isLower === lower }"
        />
    </svg>
</template>

<script setup lang="ts">
/** The mark of the upper or the lower one of two bars, for a legend. */
defineProps<{
    lower?: boolean;
}>();
</script>

<style scoped>
.bar-mark {
    flex: none;
}

.bar-mark rect {
    fill: var(--ui-border);
}

.bar-mark .bar-mark__meant {
    fill: var(--ui-text-muted);
}
</style>
