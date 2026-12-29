<template>
    <div
        :class="['stacked-bars', { 'stacked-bars--thin': bars.length > MANY_BARS }]"
        :style="{ '--name': nameWidth }"
    >
        <card-legend
            :groups="!perGroup"
            :colors="legend"
            :colors-title="title"
        />
        <div
            v-for="{ segments, ...sample } of bars"
            :key="sample.id"
            class="stacked-bars__row"
        >
            <sample-name :sample="sample" />
            <div
                class="stacked-bars__bar"
                role="img"
                :aria-label="`${sample.name}: ${segments.map(({ text }) => text).join(', ')}`"
            >
                <span
                    v-for="segment of segments"
                    :key="segment.text"
                    :style="{ flexGrow: segment.share, background: segment.color }"
                    @mouseenter="hovered = { element: $event.currentTarget as HTMLElement, text: segment.text }"
                    @mouseleave="hovered = undefined"
                />
            </div>
        </div>
        <v-tooltip
            v-if="hovered"
            :key="hovered.text"
            :model-value="true"
            :target="hovered.element"
            :text="hovered.text"
            :open-on-hover="false"
            location="top"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import SampleName from "@/components/analysis/study/SampleName.vue";
import useComparedSamples from "@/composables/study/useComparedSamples";
import { shareText, shortName } from "@/logic/processors/study/ChangeWords";
import useStudyStore from "@/store/StudyStore";

/** A part of the bars, with its share in every compared sample. */
export interface BarLayer {
    name: string;
    color: string;
    shares: number[];
    isSpecies?: boolean;
    /** Whether the legend leaves it out. */
    isNamedElsewhere?: boolean;
}

/** One bar for every compared sample, or for every group, with the parts that it is made of. */
const props = defineProps<{
    /** The parts, from left to right. */
    layers: BarLayer[];
    /** What the parts are, for the legend. */
    title: string;
    /** Whether the shares are one for every group. */
    perGroup?: boolean;
}>();

const study = useStudyStore();

const samples = useComparedSamples();
const rows = computed(() => props.perGroup
    ? [study.firstGroup!, study.secondGroup!].map(({ id, name }, i) => ({ id, name, shortName: name, second: i === 1 }))
    : samples.value);

/** With more bars than this they are thin, so that the list stays short. */
const MANY_BARS = 12;
/** A smaller part is too small to see. */
const MIN_SHARE = 0.0005;
const bars = computed(() => rows.value.map((row, i) => ({
    ...row,
    // A part that is not shown makes room for the gap beside it
    segments: props.layers
        .filter(({ shares }) => shares[i] >= MIN_SHARE)
        .map(({ name, color, shares }) => ({ text: `${name} ${shareText(shares[i])}`, color, share: shares[i] }))
})));

/** The parts in the bars. */
const legend = computed(() => props.layers
    .filter(({ shares, isNamedElsewhere }) => !isNamedElsewhere && Math.max(...shares) >= MIN_SHARE)
    .map(({ name, color, isSpecies }) => ({ name: isSpecies ? shortName(name) : name, color, isSpecies })));

/** Room for the longest name. */
const nameWidth = computed(() => `${Math.max(...bars.value.map(({ shortName }) => shortName.length))}ch`);

const hovered = ref<{ element: HTMLElement, text: string }>();
</script>

<style scoped>
.stacked-bars {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px 16px 16px;
}

.stacked-bars__row {
    display: grid;
    grid-template-columns: clamp(132px, 24px + var(--name), 220px) minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    min-height: 32px;
    font-size: 14px;
}

.stacked-bars__bar {
    display: flex;
    gap: 2px;
    height: 20px;
    overflow: hidden;
    border-radius: 4px;
}

.stacked-bars__bar > span {
    flex-basis: 0;
    min-width: 1px;
}

.stacked-bars--thin {
    gap: 2px;
}

.stacked-bars--thin .stacked-bars__row {
    min-height: 18px;
    font-size: 12px;
    line-height: 16px;
}

.stacked-bars--thin .stacked-bars__bar {
    height: 14px;
    border-radius: 3px;
}

.stacked-bars .card-legend {
    padding: 0 0 6px;
}

@container (max-width: 520px) {
    .stacked-bars__row {
        grid-template-columns: 84px minmax(0, 1fr);
    }
}
</style>
