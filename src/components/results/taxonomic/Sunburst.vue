<template>
    <visualization-controls
        ref="controls"
        caption="Click a slice to zoom in and the center node to zoom out"
        :download="() => downloadImageModalOpen = true"
        :reset="reset"
        :fullscreen="toggleFullscreen"
        :hide-download="isFullscreen"
        :hide-bar="externalControls"
        :settings="!isFullscreen"
    >
        <template #settings>
            <v-list-item density="compact">
                Sunburst settings
            </v-list-item>
            <v-list-item density="compact">
                <v-checkbox
                    v-model="useFixedColors"
                    label="Use fixed colors"
                    color="primary"
                    density="compact"
                    hide-details
                />
            </v-list-item>
        </template>

        <template #visualization>
            <div
                v-once
                ref="visualization"
                style="height: inherit;"
                class="visualization-container"
            />
        </template>
    </visualization-controls>

    <download-image
        v-if="svg"
        v-model="downloadImageModalOpen"
        :image="svg"
        filename="sunburst"
    />
</template>

<script setup lang="ts">
import { Sunburst as UnipeptSunburst, SunburstSettings, type DataNodeLike } from 'unipept-visualizations';
import {computed, onMounted, ref, useTemplateRef, watch} from 'vue';
import VisualizationControls from "@/components/results/taxonomic/VisualizationControls.vue";
import {useFullscreen} from "@vueuse/core";
import DownloadImage from "@/components/image/DownloadImage.vue";
import { nodeTooltip } from "@/logic/utils/NodeTooltip";

const props = withDefaults(defineProps<{
    ncbiRoot: DataNodeLike
    width?: number
    height?: number
    /** Whether the page shows the buttons, through the exposed actions, instead of the bar over the sunburst. */
    externalControls?: boolean
    /** Changes the settings, for example the colours. */
    configure?: (settings: SunburstSettings) => void
}>(), {
    width: 800,
    height: 500,
    configure: undefined
});

const filterId = defineModel<number>();

const controls = useTemplateRef<HTMLElement>("controls");
const visualization = useTemplateRef<HTMLDivElement>("visualization");
const visualizationObject = ref<UnipeptSunburst | undefined>(undefined);

const useFixedColors = ref(false);
const downloadImageModalOpen = ref(false);

const svg = computed(() => {
    return visualization.value?.querySelector(":scope > svg") as SVGElement;
})

const { isFullscreen, toggle } = useFullscreen(controls);

const createSunburst = (fullscreen = false): UnipeptSunburst | undefined => {
    if(!props.ncbiRoot) return;

    if (!visualization.value) {
        throw new Error("Sunburst visualization HTML-element could not be found.");
    }

    const settings = new SunburstSettings();
    settings.width = props.width;
    settings.height = props.height;
    settings.useFixedColors = useFixedColors.value;
    settings.rerootCallback = d => filterId.value = d.id;
    settings.getTooltipText = node => nodeTooltip(node);
    props.configure?.(settings);

    const sunburst = new UnipeptSunburst(
        visualization.value,
        props.ncbiRoot,
        settings,
    );

    const svgEl = visualization.value?.querySelector("svg");
    if(svgEl) {
        svgEl.setAttribute("width", "100%");
        if (fullscreen || props.externalControls) {
            svgEl.setAttribute("height", "100%");
        }
    }

    return sunburst;
}

const redraw = () => {
    const savedFilterId = filterId.value;

    if (!savedFilterId) {
        throw new Error("Filter ID for visualization was not properly set.");
    }

    visualizationObject.value = createSunburst(isFullscreen.value);
    // A new sunburst starts at the root. The labels can depend on the slice that the user zoomed in to
    filterId.value = savedFilterId;
    visualizationObject.value?.reroot(savedFilterId, false);
};

const reset = () => {
    filterId.value = 1;
    visualizationObject.value?.reroot(1, false);
};

const toggleFullscreen = async () => {
    await toggle();
    redraw();
};

watch(() => props.ncbiRoot, () => {
    filterId.value = 1;
    redraw();
});

watch([useFixedColors, () => props.configure], () => {
    redraw();
});

watch(filterId, () => {
    if (!filterId.value) {
        // No need to reroot the visualization if no valid filter ID was set.
        return;
    }

    visualizationObject.value?.reroot(filterId.value, false);
});

defineExpose({ image: svg, reset });

onMounted(() => {
    redraw();
});
</script>

<style scoped>
.visualization-container {
    display: flex;
    flex-direction: row-reverse;
}

.sunburst {
    display: flex;
    flex-direction: row-reverse;
    width: 100% !important;
}

.unipept-tooltip a {
    color: white;
}

.sunburst:deep(.sunburst-breadcrumbs) {
    margin-top: 75px !important;
}
</style>
