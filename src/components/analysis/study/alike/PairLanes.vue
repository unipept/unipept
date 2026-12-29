<template>
    <div class="pair-lanes-box">
        <div :class="['pair-lanes', { 'pair-lanes--small': small }]">
            <span
                v-if="!small"
                class="pair-lanes__middle-title"
            >Middle value</span>
            <template
                v-for="{ title, count, middle, dots, isDense } of lanes"
                :key="title"
            >
                <span class="pair-lanes__title">
                    {{ title }}
                    <span v-if="!small">{{ count }}</span>
                </span>
                <div
                    :class="['pair-lanes__lane', { 'pair-lanes__lane--dense': isDense }]"
                    role="img"
                    :aria-label="`${title}: ${count}, middle value ${shareText(middle)}`"
                >
                    <span class="pair-lanes__line" />
                    <span
                        v-for="{ x, y, text } of dots"
                        :key="text"
                        class="pair-lanes__dot"
                        :style="{ left: `${x}%`, marginTop: `${y}px` }"
                        :title="text"
                    />
                    <span
                        class="pair-lanes__middle"
                        :style="{ left: `${100 * middle / end}%` }"
                    />
                </div>
                <strong>{{ shareText(middle) }}</strong>
            </template>
            <div
                class="pair-lanes__axis"
                aria-hidden="true"
            >
                <span>0%{{ small ? ` different in ${small}` : "" }}</span>
                <span v-if="!small">{{ percentText(end / 2) }}</span>
                <span>{{ percentText(end) }}</span>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import { sampleNames } from "@/components/analysis/study/sampleNames";
import { percentText, shareText } from "@/logic/processors/study/ChangeWords";
import type { PairsPerKind, SamplePair, StudyDifferences } from "@/logic/processors/study/SampleDifferences";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** How much the samples differ, with a dot for every pair: those of the same group above those of different groups. */
const props = defineProps<{
    pairs: PairsPerKind;
    /** For a small picture, with few words: what the samples are compared by. */
    small?: keyof StudyDifferences;
}>();

const study = useStudyStore();

/** Half the height of a lane, and the distance between two dots that are above each other. */
const ROOM = 20, DOT = 9;

/** The end of the scale: the first of these that is large enough. */
const end = computed(() => {
    const largest = d3.max([...props.pairs.same.pairs, ...props.pairs.different.pairs], ({ distance }) => distance)!;
    return [0.1, 0.2, 0.5].find(value => value >= largest) ?? 1;
});

const names = computed(() => sampleNames(study));

/** Dots that would cover each other move up or down. */
const dotsOf = (pairs: SamplePair[]) => {
    const width = props.small ? 3.4 : 1.4;
    // For every height, where the last dot is
    const last = new Map<number, number>();
    const placed = d3.sort(pairs, ({ distance }) => distance).map(({ samples: [a, b], distance }) => {
        const x = 100 * distance / end.value;
        let height = 0;
        while (x - (last.get(height) ?? -Infinity) < width) {
            height = height > 0 ? -height : 1 - height;
        }
        last.set(height, x);
        return { x, height, text: `${names.value[a]} and ${names.value[b]}: ${shareText(distance)} different` };
    });
    const step = Math.min(DOT, ROOM / Math.max(1, d3.max(placed, ({ height }) => Math.abs(height))!));
    // Dots that still cover each other are see-through: the darker a place, the more pairs it has
    return { dots: placed.map(({ x, height, text }) => ({ x, y: -height * step, text })), isDense: step < DOT };
};

const lanes = computed(() => [
    { title: "Same group", ...props.pairs.same }, { title: "Different groups", ...props.pairs.different }
].map(({ title, pairs, middle }) => ({
    title, middle, count: plural(pairs.length, "pair", "pairs"), ...dotsOf(pairs)
})));
</script>

<style scoped>
.pair-lanes-box {
    container-type: inline-size;
}

.pair-lanes {
    display: grid;
    grid-template-columns: minmax(96px, 174px) minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px 16px;
    color: var(--ui-text-strong);
}

.pair-lanes__title {
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
}

.pair-lanes__title > span,
.pair-lanes__middle-title,
.pair-lanes__axis {
    font-size: 13px;
    font-weight: 400;
    color: var(--ui-text-muted);
}

.pair-lanes__title > span {
    display: block;
}

.pair-lanes__middle-title {
    grid-column: 1 / -1;
    text-align: right;
}

.pair-lanes__lane {
    position: relative;
    height: 48px;
}

.pair-lanes__line {
    position: absolute;
    top: 23px;
    right: 0;
    left: 0;
    height: 2px;
    background: var(--ui-border);
}

.pair-lanes__dot {
    position: absolute;
    top: 50%;
    width: 10px;
    height: 10px;
    border: 1px solid var(--ui-surface);
    border-radius: 50%;
    background: var(--ui-data);
    transform: translate(-50%, -50%);
}

.pair-lanes__lane--dense .pair-lanes__dot {
    border: 0;
    opacity: 0.35;
}

.pair-lanes__middle {
    position: absolute;
    top: 8px;
    bottom: 8px;
    width: 3px;
    background: var(--ui-text-strong);
    transform: translateX(-50%);
}

.pair-lanes strong {
    font-size: 20px;
    font-weight: 600;
    text-align: right;
}

.pair-lanes__axis {
    grid-column: 2;
    display: flex;
    justify-content: space-between;
}

.pair-lanes--small {
    grid-template-columns: minmax(80px, 120px) minmax(0, 1fr) auto;
}

.pair-lanes--small .pair-lanes__title {
    font-size: 14px;
}

@container (max-width: 420px) {
    .pair-lanes {
        grid-template-columns: minmax(0, 1fr) auto;
        row-gap: 2px;
    }

    .pair-lanes__title {
        grid-column: 1 / -1;
    }

    .pair-lanes__title > span {
        display: inline;
        margin-left: 6px;
    }

    .pair-lanes__axis {
        grid-column: 1;
    }
}
</style>
