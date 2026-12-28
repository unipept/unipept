<template>
    <report-card
        id="steps"
        title="The steps"
        result="Choose a step to see more"
        :view="`${pathway.key} ${view}`"
    >
        <template #actions="{ compact }">
            <control-select
                key="pathway"
                v-model="chosenPathway"
                :items="choices"
                :width="300"
                aria-label="Pathway"
            />
            <control-segments
                v-if="view === 'drawing' && canShowAll"
                key="size"
                v-model="size"
                :items="[{ value: 'main', title: 'Main steps' }, { value: 'all', title: `All ${steps.length} steps` }]"
                :collapsed="compact"
                aria-label="Steps in the picture"
            />
            <control-segments
                v-if="view === 'drawing' && species.length > 0"
                key="kind"
                v-model="kind"
                :items="KINDS"
                :collapsed="compact"
                aria-label="Colours in the picture"
            />
            <control-segments
                v-if="graph && canDraw"
                key="view"
                v-model="chosenView"
                :items="VIEWS"
                :collapsed="compact"
                aria-label="Picture"
            />
        </template>

        <div
            v-if="hasFailed"
            class="steps-card__body"
        >
            <ui-callout
                type="danger"
                role="alert"
            >
                <p>
                    The steps of this pathway could not be loaded.
                    <button
                        type="button"
                        class="ui-link"
                        @click="emit('retry')"
                    >
                        Try again
                    </button>
                </p>
            </ui-callout>
        </div>
        <v-progress-linear
            v-else-if="!graph"
            indeterminate
            color="primary"
            aria-label="Loading the steps"
        />
        <div
            v-else
            class="steps-card__body"
        >
            <ul class="steps-card__legend">
                <template v-if="view === 'drawing'">
                    <li
                        v-for="{ color, name, isSpecies } of legend"
                        :key="name"
                    >
                        <span
                            class="steps-card__color"
                            :style="{ background: color }"
                        />
                        <component :is="isSpecies ? 'em' : 'span'">{{ name }}</component>
                    </li>
                    <li class="steps-card__bars">
                        Upper bar: {{ study.firstGroup!.name }}. Lower bar: {{ study.secondGroup!.name }}.
                    </li>
                </template>
                <li>
                    <change-mark more />
                    <change-mark :more="false" />
                    clearly more or less in a family
                </li>
                <template v-if="view === 'drawing'">
                    <li v-if="unseen.some(({ enzyme }) => enzyme)">
                        <span class="steps-card__unseen" /> a step that we did not see
                    </li>
                    <li v-if="unseen.some(({ enzyme }) => !enzyme)">
                        <span class="steps-card__unseen steps-card__unseen--unknown" />
                        a step without an EC number: we cannot see these
                    </li>
                </template>
                <li v-else>
                    <span class="steps-card__color steps-card__color--seen" /> seen, without a clear change
                </li>
            </ul>
            <div
                ref="room"
                class="steps-card__picture"
            >
                <pathway-picture
                    v-if="view === 'drawing' && drawing"
                    v-model:chosen="chosen"
                    :name="pathway.name"
                    :drawing="drawing"
                    :enzymes="enzymes"
                    :kind="kind"
                    :colors="colors"
                    :name-of="nameOf"
                    :family-name="familyName"
                />
                <kegg-map
                    v-else
                    v-model:chosen="chosen"
                    :pathway="pathway.key.replace('KEGG:', '')"
                    :enzymes="enzymes"
                />
            </div>
        </div>

        <template
            v-if="graph"
            #footer
        >
            <template v-if="view === 'drawing' && drawing">
                The longer the bar, the more protein. These are
                {{ drawing.shown === drawing.seen ? "all" : `${drawing.shown} of the` }} {{ drawing.seen }} steps that we
                saw.
                <template v-if="width > 0 && drawing.width > width">Scroll to the right to see the rest.</template>
            </template>
            <template v-else>
                Scroll to zoom, and drag to move the map.
                <template v-if="!canDraw">
                    KEGG gives too few of these enzymes a place between two substances, so this is its own map.
                </template>
            </template>
            <template v-if="missing.length > 0">
                <br>Not in the picture, because KEGG gives {{ missing.length === 1 ? "it" : "them" }} no place:
                {{ missingText }}.
            </template>
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import * as d3 from "d3";
import { computed, ref, useTemplateRef, watch } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import type { MicrobeKind, ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import KeggMap from "@/components/analysis/study/steps/KeggMap.vue";
import PathwayPicture from "@/components/analysis/study/steps/PathwayPicture.vue";
import { barsOf } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import { OTHER_COLOR } from "@/components/analysis/study/taxonColors";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import type { ControlSelectItem } from "@/components/shared/controls/ControlSelect.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { drawPathway } from "@/logic/processors/pathway/PathwayDrawing";
import type { PathwayGraph } from "@/logic/processors/pathway/PathwayGraph";
import { shortName } from "@/logic/processors/study/ChangeWords";
import { formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The steps of one pathway, as a drawing or on the map of KEGG. */
const props = defineProps<{
    /** The pathways to choose from, the largest one first. */
    pathways: ShownPathway[];
    pathway: ShownPathway;
    /** Not there while it is loading. */
    graph?: PathwayGraph;
    hasFailed: boolean;
    /** All enzymes that are seen. */
    enzymes: Map<string, ShownEnzyme>;
    /** Those of this pathway with a place in the graph, and those without. */
    steps: ShownEnzyme[];
    missing: ShownEnzyme[];
    /** Whether the enzymes with a place are enough for a drawing. */
    canDraw: boolean;
    species: ShownSpecies[];
    families: ShownFamily[];
    /** The colours of the species and of the families that have one. */
    colorsOf: Record<MicrobeKind, Map<NcbiId, string>>;
    nameOf: (enzyme: string) => string;
    familyName: (family: NcbiId) => string;
}>();

/** The number of the enzyme that the user chose. */
const chosen = defineModel<string>("chosen");
const kind = defineModel<MicrobeKind>("kind", { required: true });
const emit = defineEmits<{
    "update:pathway": [key: string];
    retry: [];
}>();

const study = useStudyStore();

const chosenPathway = computed({
    get: () => props.pathway.key,
    set: key => emit("update:pathway", key)
});
const choices = computed((): ControlSelectItem<string>[] => {
    const itemsOf = (title: string, own: ShownPathway[]): ControlSelectItem<string>[] => own.length === 0 ? [] : [
        { type: "subheader", title },
        ...own.map(({ key, name, change }) => ({
            value: key, title: change?.isClear ? `${name}, ${change.change > 0 ? "more" : "less"}` : name
        }))
    ];
    return [
        ...itemsOf("Clearly changed", props.pathways.filter(({ change }) => change?.isClear)),
        ...itemsOf("No clear change", props.pathways.filter(({ change }) => !change?.isClear))
    ];
});

const KINDS: { value: MicrobeKind, title: string }[] = [
    { value: "species", title: "Species" }, { value: "family", title: "Families" }
];
const colors = computed(() => props.colorsOf[kind.value]);

type View = "drawing" | "map";
const VIEWS: { value: View, title: string }[] = [{ value: "drawing", title: "Drawn" }, { value: "map", title: "KEGG map" }];
const chosenView = ref<View>("drawing");
const view = computed((): View => props.canDraw ? chosenView.value : "map");

const size = ref<"main" | "all">("main");
watch(() => props.pathway.key, () => size.value = "main");

const room = useTemplateRef("room");
const { width } = useElementSize(room);
/** The smallest width of a picture, for one box, and the largest height of one with only the main steps. */
const MIN_WIDTH = 190, MAX_HEIGHT = 1000;
const drawingOf = (all: boolean) => props.graph && drawPathway(
    props.graph, props.enzymes, { width: Math.max(MIN_WIDTH, Math.floor(width.value)), height: MAX_HEIGHT }, all
);
const mainDrawing = computed(() => drawingOf(false));
const canShowAll = computed(() => mainDrawing.value !== undefined && mainDrawing.value.shown < mainDrawing.value.seen);
const drawing = computed(() => size.value === "all" && canShowAll.value ? drawingOf(true) : mainDrawing.value);
const unseen = computed(() => (drawing.value?.steps ?? []).map(({ step }) => step).filter(({ isSeen }) => !isSeen));

/** The colours that are in the picture, with their names. */
const legend = computed(() => {
    const used = new Set((drawing.value?.steps ?? []).flatMap(({ step: { enzyme, isSeen } }) => isSeen
        ? barsOf(props.enzymes.get(enzyme!)!, kind.value, colors.value).flat().map(({ color }) => color)
        : []));
    const names = new Map((kind.value === "species" ? props.species : props.families).map(({ id, name }) => [id, name]));
    const named = [...colors.value].filter(([, color]) => used.has(color)).map(([id, color]) =>
        ({ color, name: shortName(names.get(id)!), isSpecies: kind.value === "species" }));
    return used.has(OTHER_COLOR) ? [...named, { color: OTHER_COLOR, name: "other or unknown", isSpecies: false }] : named;
});

/** The number of enzymes without a place that are named. */
const NAMED = 3;
const missingText = computed(() => {
    const named = props.missing.slice(0, NAMED).map(({ number }) => `${props.nameOf(number)} (${number})`);
    const rest = props.missing.length - named.length;
    return d3.merge([named, rest > 0 ? [`${formatNumber(rest)} more`] : []]).join(", ").replace(/, ([^,]*)$/, " and $1");
});
</script>

<style scoped>
.steps-card__body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 14px 16px 20px;
}

.steps-card__legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 18px;
    margin: 0;
    padding: 0 !important;
    list-style: none;
}

.steps-card__legend li {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.steps-card__legend .steps-card__bars {
    flex-basis: 100%;
}

.steps-card__color {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.steps-card__color--seen {
    background: var(--ui-border-strong);
    opacity: 0.5;
}

.steps-card__unseen {
    width: 22px;
    height: 12px;
    border: 1px dashed var(--ui-text-muted);
    border-radius: 3px;
}

.steps-card__unseen--unknown {
    border-style: dotted;
}

/* A pathway with many substances in one step can be wider than the card. */
.steps-card__picture {
    overflow-x: auto;
    padding: 2px 2px 4px;
}
</style>
