<template>
    <component :is="isSpecies ? 'em' : 'span'">{{ name }}</component>
</template>

<script setup lang="ts">
/** A name on a page, in italics when it is that of a species. */
defineProps<{
    name: string;
    isSpecies?: boolean;
}>();
</script>
