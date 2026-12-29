<template>
    <v-tooltip
        v-if="hovered"
        :key="hovered.text"
        :model-value="true"
        :target="hovered.element"
        :text="hovered.text"
        :open-on-hover="false"
        location="top"
    />
</template>

<script setup lang="ts">
/** A small part of a figure that the mouse points at, and what it is. */
export interface Hovered {
    element: HTMLElement;
    text: string;
}

/** One tooltip for all parts of a figure, because it can have hundreds of them. */
defineProps<{
    hovered?: Hovered;
}>();
</script>
