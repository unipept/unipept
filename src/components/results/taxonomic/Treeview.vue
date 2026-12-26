<template>
    <visualization-controls
        ref="controls"
        caption="Scroll to zoom, drag to pan, click a node to expand, right click a node to set as root"
        :download="() => downloadImageModalOpen = true"
        :reset="reset"
        :fullscreen="toggleFullscreen"
        :hide-download="isFullscreen"
        :hide-bar="externalControls && !isFullscreen"
    >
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
        filename="treeview"
    />
</template>

<script setup lang="ts">
import { Treeview as UnipeptTreeview, TreeviewSettings, DataNodeLike } from 'unipept-visualizations';
import {computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch} from 'vue';
import VisualizationControls from "@/components/results/taxonomic/VisualizationControls.vue";
import {useElementSize, useFullscreen} from "@vueuse/core";
import DownloadImage from "@/components/image/DownloadImage.vue";
import { branchColors as branchColorOf } from "@/logic/utils/BranchColors";

const props = defineProps<{
    ncbiRoot: DataNodeLike
    linkStrokeColor?: (d: any) => string
    nodeStrokeColor?: (d: any) => string
    nodeFillColor?: (d: any) => string
    /**
     * The colours of the branches: each child of the root starts a branch with the next colour, in the order of the
     * icicle (most counts first), and the nodes below it have the colour of their branch. Without them, the tree has
     * the colours of the library.
     */
    branchColors?: string[]
    /** Whether the page shows the buttons, through the exposed actions, instead of the bar over the tree. */
    externalControls?: boolean
    /** What the tree counts, in the singular and the plural. */
    unit?: [string, string]
}>();

const controls = useTemplateRef<HTMLElement>("controls");
const visualization = useTemplateRef<HTMLDivElement>("visualization");
const visualizationObject = ref<UnipeptTreeview | undefined>(undefined);

const downloadImageModalOpen = ref(false);

const svg = computed(() => visualizationObject.value?.element.querySelector<SVGSVGElement>(":scope > svg"))

const { isFullscreen, toggle } = useFullscreen(controls);
const { width, height } = useElementSize(controls);

const createTreeview = (fullscreen = false): UnipeptTreeview | undefined => {
    if(!props.ncbiRoot) return;

    if (!visualization.value) {
        throw new Error("Treeview visualization HTML-element could not be found.");
    }

    const settings = new TreeviewSettings();
    settings.width = width.value;
    settings.height = height.value;
    settings.getTooltipText = (node: DataNodeLike) => tooltipContent(node, props.unit);

    if (props.linkStrokeColor) {
        settings.linkStrokeColor = props.linkStrokeColor;
    }

    if (props.nodeStrokeColor) {
        settings.nodeStrokeColor = props.nodeStrokeColor;
    }

    if (props.nodeFillColor) {
        settings.nodeFillColor = props.nodeFillColor;
    }

    if (props.branchColors && props.branchColors.length > 0) {
        settings.colorProvider = branchColorOf(props.ncbiRoot, props.branchColors);
    }

    const treeview = new UnipeptTreeview(
        visualization.value,
        props.ncbiRoot,
        settings,
    );

    if(fullscreen) {
        const svgEl = visualization.value?.querySelector("svg");
        if(svgEl) {
            svgEl.setAttribute("height", "100%");
            svgEl.setAttribute("width", "100%");
        }
    }

    return treeview;
}

/** Builds the tree at the size of its box. A box without a size, for example while it is hidden, gets no tree. */
const redraw = () => {
    if (width.value === 0 || height.value === 0) {
        return;
    }
    visualizationObject.value = createTreeview(!isFullscreen.value);
};

// A change of the width and the height in the same frame, or of the data, builds the tree once.
let frame = 0;
const scheduleRedraw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
        frame = 0;
        redraw();
    });
};

const reset = () => {
    visualizationObject.value?.reset();
};

const toggleFullscreen = async () => {
    await toggle();
    scheduleRedraw();
};

watch([width, height, () => props.ncbiRoot], scheduleRedraw);

defineExpose({ image: svg, reset });

onMounted(scheduleRedraw);
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<script lang="ts">
const tooltipContent = (d: DataNodeLike, [one, many]: [string, string] = ["sequence", "sequences"]): string => {
    const counted = (count = 0) => `${count} ${count === 1 ? one : many}`;
    return `${counted(d.selfCount)} specific to this level<br/>${counted(d.count)} specific to this level or lower`;
};
</script>

<style scoped>
.visualization-container {
    width: 100%;
}
</style>
