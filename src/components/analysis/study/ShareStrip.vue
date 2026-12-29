<template>
    <svg
        ref="strip"
        :class="['share-strip', { 'share-strip--dense': isDense }]"
        :viewBox="`0 ${PLACES[part].top} ${width} ${PLACES[part].height}`"
        :style="{ height: `${PLACES[part].height}px` }"
        :role="part === 'scale' ? undefined : 'img'"
        :aria-label="part === 'scale' ? undefined : label"
        :aria-hidden="part === 'scale' ? true : undefined"
    >
        <template
            v-for="{ share, text, anchor } of TICKS"
            :key="share"
        >
            <line
                v-if="part !== 'scale'"
                :x1="x(share)"
                :x2="x(share)"
                y1="0"
                y2="34"
            />
            <text
                v-if="part !== 'samples'"
                :x="x(share)"
                y="49"
                :text-anchor="anchor"
            >
                {{ text }}
            </text>
        </template>
        <circle
            v-for="(share, i) of first"
            :key="`first ${i}`"
            :cx="x(share)"
            cy="10"
            r="3.75"
            class="share-strip__ring"
        />
        <template v-if="isDense">
            <circle
                v-for="(share, i) of first"
                :key="`inside ${i}`"
                :cx="x(share)"
                cy="10"
                r="2.875"
                class="share-strip__inside"
            />
        </template>
        <circle
            v-for="(share, i) of second"
            :key="`second ${i}`"
            :cx="x(share)"
            cy="25"
            r="4.5"
            class="share-strip__disc"
        />
    </svg>
</template>

<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import { computed, useTemplateRef } from "vue";
import { MANY_SAMPLES } from "@/composables/study/useComparedSamples";
import { shareText } from "@/logic/processors/study/ChangeWords";

/**
 * The share in every sample: a ring for each sample of the first group, and a disc for each of the second. Every step of
 * the scale is ten times more, so that small shares are visible too. The rows of a table can have the samples alone, with
 * the scale once above them. It is as wide as its place.
 */
const props = withDefaults(defineProps<{
    first?: number[];
    second?: number[];
    part?: "whole" | "samples" | "scale";
}>(), {
    first: () => [],
    second: () => [],
    part: "whole"
});

/** Many samples cover each other. Then the marks of a group become one shape, open for the rings and filled for the discs. */
const isDense = computed(() => props.first.length + props.second.length > MANY_SAMPLES);

const PLACES = { whole: { top: 0, height: 52 }, samples: { top: 0, height: 34 }, scale: { top: 38, height: 14 } };

/** The width until it is measured. */
const WIDTH = 240;
const strip = useTemplateRef<SVGSVGElement>("strip");
const { width: measured } = useElementSize(strip);
const width = computed(() => measured.value || WIDTH);

const TICKS = [
    { share: 0, text: "0", anchor: "start" },
    { share: 0.0001, text: "0.01%", anchor: "middle" },
    { share: 0.01, text: "1%", anchor: "middle" },
    { share: 1, text: "100%", anchor: "end" }
] as const;

/** Below 0.01%, the scale goes to 0 in one step. */
const x = (share: number) => 8 + (width.value - 16) * (share < 0.0001
    ? 0.26 * share / 0.0001
    : 0.26 + 0.74 * (Math.log10(share) + 4) / 4);

const label = computed(() => [props.first, props.second]
    .map((shares, i) => `${i === 0 ? "First" : "Second"} group: ${shares.map(shareText).join(", ")}`)
    .join(". "));
</script>

<style scoped>
.share-strip {
    display: block;
    width: 100%;
    overflow: visible;
}

.share-strip line {
    stroke: var(--ui-border);
}

.share-strip text {
    font-size: 12px;
    fill: var(--ui-text-muted);
}

.share-strip__ring {
    fill: var(--ui-surface);
    stroke: var(--ui-text-muted);
    stroke-width: 1.75;
}

.share-strip__disc {
    fill: var(--ui-text-muted);
    stroke: var(--ui-surface);
}

.share-strip__inside {
    fill: var(--ui-surface);
}

.share-strip--dense .share-strip__disc {
    stroke: none;
}
</style>
