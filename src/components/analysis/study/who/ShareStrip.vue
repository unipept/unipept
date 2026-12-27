<template>
    <svg
        class="share-strip"
        viewBox="0 0 240 52"
        role="img"
        :aria-label="label"
    >
        <template
            v-for="{ share, text, anchor } of TICKS"
            :key="share"
        >
            <line
                :x1="x(share)"
                :x2="x(share)"
                y1="0"
                y2="34"
            />
            <text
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
import { computed } from "vue";
import { shareText } from "@/logic/processors/study/ChangeWords";

/**
 * The share in every sample: a ring for each sample of the first group, and a disc for each of the second. Every step of
 * the scale is ten times more, so that small shares are visible too.
 */
const props = defineProps<{
    first: number[];
    second: number[];
}>();

const TICKS = [
    { share: 0, text: "0", anchor: "start" },
    { share: 0.0001, text: "0.01%", anchor: "middle" },
    { share: 0.01, text: "1%", anchor: "middle" },
    { share: 1, text: "100%", anchor: "end" }
] as const;

/** Below 0.01%, the scale goes to 0 in one step. */
const x = (share: number) => 8 + 224 * (share < 0.0001
    ? 0.26 * share / 0.0001
    : 0.26 + 0.74 * (Math.log10(share) + 4) / 4);

const label = computed(() => [props.first, props.second]
    .map((shares, i) => `${i === 0 ? "First" : "Second"} group: ${shares.map(shareText).join(", ")}`)
    .join(". "));
</script>

<style scoped>
.share-strip {
    display: block;
    width: 240px;
    max-width: 100%;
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
</style>
