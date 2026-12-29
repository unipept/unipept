<template>
    <button
        type="button"
        :class="[
            'step-button',
            ...enzyme.directions.map(direction => `step-button--${direction}`),
            enzyme.seems && `step-button--unsure step-button--${enzyme.seems}`
        ]"
        :aria-pressed="pressed"
        :title="title"
    >
        <span class="step-button__head">
            <span class="step-button__number">{{ enzyme.number }}</span>
            <span
                v-if="where"
                class="step-button__where"
            >{{ where }}</span>
        </span>
        <span class="step-button__name">{{ name }}</span>
        <step-bars
            :bars="bars"
            :averages="enzyme.averages"
            :largest="largest"
        />
        <span
            v-if="enzyme.isClear || enzyme.seems"
            class="step-button__badges"
        >
            <step-badge
                v-for="direction of enzyme.directions"
                :key="direction"
                :more="direction === 'more'"
            />
            <step-badge
                v-if="enzyme.seems"
                :more="enzyme.seems === 'more'"
                unsure
            />
        </span>
    </button>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { seemsText } from "@/components/analysis/study/steps/ShownEnzyme";
import type { BarPart, ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import StepBadge from "@/components/analysis/study/steps/StepBadge.vue";
import StepBars from "@/components/analysis/study/steps/StepBars.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";

/**
 * A step in the drawing of a pathway: its enzyme, how much there is of it, and where it changes. The border has the
 * colour of the change, and its mark on the corner. With changes in both directions it has both. The border is a dashed
 * line when there seems to be a change, but it is not clear.
 */
const props = defineProps<{
    enzyme: ShownEnzyme;
    name: string;
    bars: [BarPart[], BarPart[]];
    largest: number;
    pressed: boolean;
    familyName: (family: NcbiId) => string;
}>();

/** Where the clear changes are. One family has its name, and more of them are counted. */
const where = computed(() => {
    const { more, less } = props.enzyme;
    if (more.length > 0 && less.length > 0) {
        return `${more.length} more, ${less.length} less`;
    }
    const families = [...more, ...less];
    if (families.length === 0) {
        return props.enzyme.isClear ? "all microbes" : undefined;
    }
    return families.length > 1 ? `${families.length} families` : families.map(props.familyName)[0];
});

const title = computed(() => {
    const { more, less, change, seems } = props.enzyme;
    const changes = [["more", more], ["less", less]] as const;
    return [
        props.name,
        ...change?.isClear ? [`clearly ${change.change > 0 ? "more" : "less"} in all microbes together`] : [],
        ...seems ? [seemsText(props.enzyme)] : [],
        ...changes.flatMap(([word, families]) => families.map(family => `clearly ${word} in ${props.familyName(family)}`))
    ].join(", ");
});
</script>

<style scoped>
.step-button {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 6px 7px 5px 8px;
    border: 1px solid var(--ui-border);
    border-radius: 6px;
    background: var(--ui-surface);
    text-align: left;
    cursor: pointer;
}

.step-button:hover {
    background: var(--ui-surface-hover);
}

/* The text stays in its place when the border is thicker. */
.step-button--more,
.step-button--less {
    padding: 4px 5px 3px 6px;
    border-width: 3px;
}

.step-button--more {
    border-color: var(--ui-more);
}

.step-button--less {
    border-color: var(--ui-less);
}

.step-button--more.step-button--less {
    border-color: var(--ui-more) var(--ui-less) var(--ui-less) var(--ui-more);
}

.step-button[aria-pressed="true"] {
    box-shadow: 0 0 0 2px var(--ui-surface), 0 0 0 4px var(--ui-text-strong);
}

.step-button--unsure {
    border-style: dashed;
    border-width: 2px;
    padding: 5px 6px 4px 7px;
}

.step-button__badges {
    position: absolute;
    top: -15px;
    right: -9px;
    display: flex;
    gap: 2px;
}

.step-button:focus-visible {
    outline: 2px solid var(--ui-action);
    outline-offset: 2px;
}

.step-button__head {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 16px;
    font-size: 12px;
    line-height: 16px;
    color: var(--ui-text-strong);
}

.step-button__number {
    flex: 1 0 auto;
    font-family: "Roboto Mono", monospace;
    color: var(--ui-link);
}

.step-button__where {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.step-button__name {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-size: 13px;
    line-height: 16px;
    color: var(--ui-text-strong);
}
</style>
