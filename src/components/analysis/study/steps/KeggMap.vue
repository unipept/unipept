<template>
    <loading-bar
        v-if="map.loading.value"
        label="Loading the map"
    />
    <ui-callout
        v-else-if="map.error.value"
        type="danger"
        role="alert"
    >
        <p>
            The map could not be loaded.
            <button
                type="button"
                class="ui-link"
                @click="map.fetchVisualization(pathway)"
            >
                Try again
            </button>
        </p>
    </ui-callout>
    <div
        v-else
        :ref="element => map.vizWrapper.value = element as HTMLElement"
        class="kegg-map"
        :style="{ height: `${height}px` }"
    >
        <pathway-interactive-image
            v-model:scale="map.scale.value"
            v-model:translate="map.translate.value"
        >
            <div class="kegg-map__image">
                <img
                    :ref="element => map.imgRef.value = element as HTMLImageElement"
                    :src="map.pngUrl.value"
                    alt="Map of the pathway, drawn by KEGG"
                    @load="map.onImageLoad()"
                >
                <pathway-image-overlay
                    v-if="map.imageLoaded.value"
                    :areas="areas"
                    :scale="1"
                    @click:area="choose"
                />
            </div>
        </pathway-interactive-image>
    </div>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import LoadingBar from "@/components/analysis/study/LoadingBar.vue";
import type { Direction, ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import PathwayImageOverlay from "@/components/pathway/PathwayImageOverlay.vue";
import PathwayInteractiveImage from "@/components/pathway/PathwayInteractiveImage.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import { usePathwayVisualization } from "@/composables/pathway/usePathwayVisualization";

/** The map of KEGG, with a colour for every box of which an enzyme is seen. */
const props = defineProps<{
    /** The id of the pathway, for example "map00500". */
    pathway: string;
    enzymes: Map<string, ShownEnzyme>;
}>();

/** The number of the enzyme that the user chose. */
const chosen = defineModel<string>("chosen");

const map = usePathwayVisualization();
watch(() => props.pathway, id => map.fetchVisualization(id), { immediate: true });

/** Not higher than the image is when all of it is visible. */
const height = computed(() => map.imageLoaded.value
    ? Math.min(map.containerHeight.value, map.imgHeight.value * map.initialScale.value)
    : map.containerHeight.value);

interface Area {
    info?: { ecNumbers?: { id: string }[] };
}
/** The enzymes of a box that are seen, those that change clearly first, and then those that seem to change. */
const seenIn = ({ info }: Area): ShownEnzyme[] => (info?.ecNumbers ?? [])
    .flatMap(({ id }) => props.enzymes.get(id) ?? [])
    .sort((a, b) => certainty(b) - certainty(a) || b.amount - a.amount);
const certainty = ({ isClear, seems }: ShownEnzyme) => isClear ? 2 : seems ? 1 : 0;

const areas = computed(() => map.rawAreas.value.map((area: Area) => {
    const seen = seenIn(area);
    const colorsOf = (directionsOf: (enzyme: ShownEnzyme) => Direction[], suffix = "") => (["more", "less"] as const)
        .filter(direction => seen.some(enzyme => directionsOf(enzyme).includes(direction)))
        .map(direction => `var(--ui-${direction}${suffix})`);
    const clear = colorsOf(({ directions }) => directions);
    const unsure = colorsOf(({ seems }) => seems ? [seems] : [], "-unsure");
    const colors = clear.length > 0 ? clear : unsure;
    return {
        ...area,
        colors: seen.length > 0 && colors.length === 0 ? ["var(--ui-border-strong)"] : colors,
        isChosen: seen.some(({ number }) => number === chosen.value)
    };
}));

const choose = (area: Area) => {
    const [enzyme] = seenIn(area);
    if (enzyme) {
        chosen.value = enzyme.number;
    }
};
</script>

<style scoped>
.kegg-map__image {
    position: relative;
    display: inline-block;
}

.kegg-map__image img {
    display: block;
    max-width: none;
}

/* A download has the whole map, also when the user looks at a part of it. The picture has two pixels for each of these. */
.is-whole-figure .kegg-map {
    height: 0 !important;
}

.is-whole-figure .kegg-map :deep(.interactive-image-container) {
    overflow: visible;
}

.is-whole-figure .kegg-map :deep(.interactive-image-container > div) {
    transform: scale(0.5) !important;
}
</style>
