<template>
    <button
        type="button"
        :class="['step-button', { 'step-button--clear': enzyme.isClear }]"
        :aria-pressed="pressed"
        :title="title"
    >
        <span class="step-button__head">
            <span class="step-button__number">{{ enzyme.number }}</span>
            <span
                v-for="{ more, text } of marks"
                :key="String(more)"
                class="step-button__mark"
            >
                <change-mark :more="more" />
                <span>{{ text }}</span>
            </span>
        </span>
        <span class="step-button__name">{{ name }}</span>
        <step-bars
            :bars="bars"
            :averages="enzyme.averages"
            :largest="largest"
        />
    </button>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import type { BarPart, ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import StepBars from "@/components/analysis/study/steps/StepBars.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";

/** A step in the drawing of a pathway: its enzyme, how much there is of it, and the families in which it changes. */
const props = defineProps<{
    enzyme: ShownEnzyme;
    name: string;
    bars: [BarPart[], BarPart[]];
    largest: number;
    pressed: boolean;
    familyName: (family: NcbiId) => string;
}>();

/** One family has its name, and more of them are counted. With both marks there is only room for the counts. */
const marks = computed(() => {
    const { more, less } = props.enzyme;
    const hasBoth = more.length > 0 && less.length > 0;
    return [{ more: true, families: more }, { more: false, families: less }]
        .filter(({ families }) => families.length > 0)
        .map(({ more, families }) => ({
            more,
            text: hasBoth ? `${families.length}` : families.length > 1
                ? `${families.length} families`
                : props.familyName(families[0])
        }));
});

const title = computed(() => {
    const changes = [["more", props.enzyme.more], ["less", props.enzyme.less]] as const;
    return [
        props.name,
        ...changes.flatMap(([word, families]) => families.map(family => `clearly ${word} in ${props.familyName(family)}`))
    ].join(", ");
});
</script>

<style scoped>
.step-button {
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

.step-button--clear {
    border-color: var(--ui-text-muted);
}

.step-button[aria-pressed="true"] {
    border-color: var(--ui-text-strong);
    box-shadow: 0 0 0 1px var(--ui-text-strong);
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

.step-button__mark {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
}

.step-button__mark > span {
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
