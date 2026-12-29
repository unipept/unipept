<template>
    <div
        class="pathway-picture"
        role="group"
        :aria-label="`The steps of ${name}`"
        :style="{ width: `${Math.ceil(drawing.width)}px`, height: `${Math.ceil(drawing.height)}px` }"
    >
        <pathway-arrows :drawing="drawing" />
        <span
            v-for="({ name: substance, lines, ...place }, i) of drawing.substances"
            :key="`substance ${i}`"
            :class="['pathway-picture__substance', { 'pathway-picture__substance--unnamed': lines.length === 0 }]"
            :style="styleOf(place)"
            :title="substance || 'KEGG gives this substance no name'"
        >
            <span
                v-for="line of lines"
                :key="line"
            >{{ line }}</span>
        </span>
        <template
            v-for="{ step: { enzyme, others = [], isSeen }, ...place } of drawing.steps"
            :key="`${enzyme} ${place.x} ${place.y}`"
        >
            <step-button
                v-if="isSeen"
                :style="styleOf(place)"
                :enzyme="enzymes.get(enzyme!)!"
                :name="nameOf(enzyme!)"
                :bars="bars.get(enzyme!)!"
                :largest="largest"
                :pressed="chosen === enzyme"
                :family-name="familyName"
                @click="chosen = enzyme"
            />
            <span
                v-else
                :class="['pathway-picture__unseen', { 'pathway-picture__unseen--unknown': !enzyme }]"
                :style="styleOf(place)"
                :title="unseenText(enzyme, others)"
            >{{ others.length > 0 ? `${enzyme}, …` : enzyme }}</span>
        </template>
    </div>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import PathwayArrows from "@/components/analysis/study/steps/PathwayArrows.vue";
import { barsOf } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import StepButton from "@/components/analysis/study/steps/StepButton.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { PathwayDrawing } from "@/logic/processors/pathway/PathwayDrawing";

/** A pathway with its steps from top to bottom. Every step that was seen is a button. */
const props = defineProps<{
    name: string;
    drawing: PathwayDrawing;
    enzymes: Map<string, ShownEnzyme>;
    kind: MicrobeKind;
    /** The colours of the species or families. */
    colors: Map<NcbiId, string>;
    nameOf: (enzyme: string) => string;
    familyName: (family: NcbiId) => string;
}>();

/** The number of the enzyme that the user chose. */
const chosen = defineModel<string>("chosen");

const seen = computed(() =>
    props.drawing.steps.flatMap(({ step: { enzyme, isSeen } }) => isSeen ? [props.enzymes.get(enzyme!)!] : []));
const largest = computed(() => d3.max(seen.value, ({ amount }) => amount)!);
const bars = computed(() =>
    new Map(seen.value.map(enzyme => [enzyme.number, barsOf(enzyme, props.kind, props.colors)])));

const unseenText = (enzyme?: string, others: string[] = []) => enzyme
    ? `${[enzyme, ...others].join(" or ")} is needed to go from here to there, but we did not see it.`
    : "KEGG has no full EC number for this step, so we cannot see it.";

const styleOf = ({ x, y, width, height }: { x: number, y: number, width: number, height: number }) =>
    ({ left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
</script>

<style scoped>
.pathway-picture {
    position: relative;
    margin: 0 auto;
}

.pathway-picture > :not(svg) {
    position: absolute;
}

.pathway-picture__substance {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: 15px;
    background: var(--ui-surface-hover);
    font-size: 13px;
    font-weight: 500;
    line-height: 15px;
    white-space: nowrap;
    color: var(--ui-text-strong);
}

.pathway-picture__substance--unnamed {
    background: var(--ui-text-muted);
}

.pathway-picture__unseen {
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px dashed var(--ui-text-muted);
    border-radius: 6px;
    background: var(--ui-surface);
    font-family: "Roboto Mono", monospace;
    font-size: 12px;
    color: var(--ui-text-muted);
}

.pathway-picture__unseen--unknown {
    border-style: dotted;
}
</style>
