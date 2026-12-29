<template>
    <component :is="isSpecies ? 'em' : 'span'">{{ text }}</component>
</template>

<script setup lang="ts">
/** A text on a page, in italics when it is the name of a species. */
defineProps<{
    text: string;
    isSpecies?: boolean;
}>();
</script>
