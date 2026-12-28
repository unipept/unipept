<template>
    <svg
        :viewBox="`0 0 ${drawing.width} ${drawing.height}`"
        class="pathway-arrows"
        aria-hidden="true"
    >
        <path :d="linesOf(true)" />
        <path
            :d="linesOf(false)"
            stroke-dasharray="4 4"
        />
        <path
            :d="drawing.arrows.map(({ heads }) => heads).join('')"
            class="pathway-arrows__heads"
        />
        <slot />
    </svg>
</template>

<script setup lang="ts">
import type { PathwayDrawing } from "@/logic/processors/pathway/PathwayDrawing";

/** The arrows of a drawing. Those of a step that was not seen are dashed. */
const props = defineProps<{
    drawing: PathwayDrawing;
}>();

const linesOf = (seen: boolean) =>
    props.drawing.arrows.filter(({ isSeen }) => isSeen === seen).map(({ line }) => line).join("");
</script>

<style scoped>
.pathway-arrows {
    display: block;
    width: 100%;
    height: 100%;
}

.pathway-arrows path {
    fill: none;
    stroke: var(--ui-text-muted);
    stroke-width: 1.5;
}

.pathway-arrows .pathway-arrows__heads {
    fill: var(--ui-text-muted);
    stroke: none;
}
</style>
