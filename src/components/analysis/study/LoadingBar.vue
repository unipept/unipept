<template>
    <v-progress-linear
        indeterminate
        color="primary"
        :aria-label="label"
    />
</template>

<script setup lang="ts">
/** The line in a card that waits for a part of its content. */
defineProps<{
    /** What it waits for, for a screen reader. */
    label: string;
}>();
</script>
