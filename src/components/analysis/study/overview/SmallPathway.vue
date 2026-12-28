<template>
    <pathway-arrows
        class="small-pathway"
        :drawing="drawing"
    >
        <rect
            v-for="({ x, y, width, height }, i) of drawing.substances"
            :key="`substance ${i}`"
            :x="x"
            :y="y"
            :width="width"
            :height="height"
            rx="15"
            class="small-pathway__substance"
        />
        <g
            v-for="({ enzyme, bars, x, y, width, height, isSeen }, i) of steps"
            :key="i"
            :transform="`translate(${x} ${y})`"
        >
            <rect
                :width="width"
                :height="height"
                rx="8"
                :class="['small-pathway__step', {
                    'small-pathway__step--more': enzyme?.directions.includes('more') || enzyme?.seems === 'more',
                    'small-pathway__step--less': enzyme?.directions.includes('less') || enzyme?.seems === 'less',
                    'small-pathway__step--unsure': enzyme?.seems,
                    'small-pathway__step--unseen': !isSeen
                }]"
            />
            <path
                v-if="enzyme?.directions.length === 2"
                :d="`M${width} 8V${height - 8}a8 8 0 0 1 -8 8H8`"
                class="small-pathway__other-side"
            />
            <template v-if="enzyme">
                <rect
                    x="14"
                    y="16"
                    width="96"
                    height="9"
                    rx="4.5"
                    class="small-pathway__substance"
                />
                <path
                    v-if="enzyme.directions.includes('more')"
                    d="M156 10l12 20h-24Z"
                    class="small-pathway__more"
                />
                <path
                    v-if="enzyme.directions.includes('less')"
                    :d="enzyme.directions.length === 2 ? 'M128 30l12 -20h-24Z' : 'M156 30l12 -20h-24Z'"
                    class="small-pathway__less"
                />
                <rect
                    v-for="(part, j) of bars"
                    :key="j"
                    v-bind="part"
                    height="16"
                />
            </template>
        </g>
    </pathway-arrows>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import PathwayArrows from "@/components/analysis/study/steps/PathwayArrows.vue";
import { barsOf } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { PathwayDrawing } from "@/logic/processors/pathway/PathwayDrawing";

/** A pathway without words, which shows the steps that change and who makes them. */
const props = defineProps<{
    drawing: PathwayDrawing;
    enzymes: Map<string, ShownEnzyme>;
    kind: MicrobeKind;
    /** The colours of the species or families. */
    colors: Map<NcbiId, string>;
}>();

const BAR_WIDTH = 154;

const steps = computed(() => {
    const seen = props.drawing.steps.map(({ step, ...place }) => ({
        ...place, isSeen: step.isSeen, enzyme: step.isSeen ? props.enzymes.get(step.enzyme!) : undefined
    }));
    const largest = d3.max(seen, ({ enzyme }) => enzyme?.amount ?? 0)!;
    return seen.map(step => ({
        ...step,
        bars: (step.enzyme ? barsOf(step.enzyme, props.kind, props.colors) : []).flatMap((bar, group) => {
            const ends = d3.cumsum(bar, ({ share }) => share);
            return bar.map(({ color, share }, i) => ({
                x: 14 + BAR_WIDTH * (ends[i] - share) / largest,
                y: 40 + 21 * group,
                width: Math.max(1, BAR_WIDTH * share / largest),
                fill: color
            }));
        })
    }));
});
</script>

<style scoped>
.small-pathway {
    height: 158px;
}

.small-pathway__substance {
    fill: var(--ui-border);
}

.small-pathway__step {
    fill: var(--ui-surface);
    stroke: var(--ui-border-strong);
    stroke-width: 2;
}

.small-pathway__step--more,
.small-pathway__step--less,
.small-pathway .small-pathway__other-side {
    stroke-width: 6;
}

.small-pathway__step--less,
.small-pathway .small-pathway__other-side {
    stroke: var(--ui-less);
}

.small-pathway__step--more {
    stroke: var(--ui-more);
}

.small-pathway .small-pathway__other-side {
    fill: none;
}

.small-pathway__step--unsure {
    stroke-width: 4;
    stroke-dasharray: 10 7;
}

.small-pathway__step--unseen {
    stroke-dasharray: 8 6;
}

.small-pathway .small-pathway__more {
    fill: var(--ui-more);
    stroke: none;
}

.small-pathway .small-pathway__less {
    fill: var(--ui-less);
    stroke: none;
}
</style>
