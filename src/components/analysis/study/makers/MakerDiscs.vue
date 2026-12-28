<template>
    <span
        v-if="Math.max(...averages) === 0"
        class="maker-discs__none"
    >–</span>
    <svg
        v-else
        :class="[
            'maker-discs',
            { 'maker-discs--rest': isRest },
            change?.isClear && `maker-discs--${change.change > 0 ? 'more' : 'less'}`
        ]"
        viewBox="-20 -20 40 40"
        role="img"
        :aria-label="label"
    >
        <title>{{ label }}</title>
        <circle
            class="maker-discs__second"
            :r="radius(averages[1])"
        />
        <circle
            class="maker-discs__first"
            :r="radius(averages[0])"
        />
    </svg>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { RowPart } from "@/components/analysis/study/makers/ShownPathway";
import { shareText, verdictText } from "@/logic/processors/study/ChangeWords";

/**
 * How much of a pathway one species or family makes: the area of the ring is the share in the first group, and the area
 * of the disc the share in the second. Only a clear change has a colour, and the rest is lighter, as it has no test.
 */
const props = defineProps<RowPart>();

const LARGEST_RADIUS = 17;
/** A share that is smaller stays visible. */
const SMALLEST_RADIUS = 1.3;
const radius = (share: number) => share === 0
    ? 0
    : Math.max(SMALLEST_RADIUS, LARGEST_RADIUS * Math.sqrt(share / props.largest));

const label = computed(() => {
    const shares = props.averages.map(shareText).join(" → ");
    return props.isRest ? shares : `${shares}, ${verdictText(props.change)}`;
});
</script>

<style scoped>
.maker-discs {
    display: block;
    width: 40px;
    height: 40px;
    margin: 0 auto;
}

.maker-discs__second {
    fill: color-mix(in srgb, var(--ui-text-muted) 65%, var(--ui-surface));
}

.maker-discs__first {
    fill: none;
    stroke: var(--ui-text-strong);
    stroke-width: 1.5;
}

.maker-discs--rest .maker-discs__second {
    fill: var(--ui-border-strong);
    fill-opacity: 0.5;
}

.maker-discs--rest .maker-discs__first {
    stroke: var(--ui-border-strong);
}

.maker-discs--more .maker-discs__second {
    fill: var(--ui-more);
}

.maker-discs--less .maker-discs__second {
    fill: var(--ui-less);
}

.maker-discs--less .maker-discs__first {
    stroke: var(--ui-less);
}

.maker-discs__none {
    color: var(--ui-text-muted);
}
</style>
