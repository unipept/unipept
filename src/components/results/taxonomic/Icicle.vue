<template>
    <visualization-controls
        ref="controls"
        caption="Click a cell to zoom in, click the first column or press Escape to zoom out"
        :download="() => downloadImageModalOpen = true"
        :reset="reset"
        :fullscreen="toggle"
        :hide-download="isFullscreen"
        :overlap="false"
        :hide-bar="externalControls && !isFullscreen"
    >
        <template #visualization>
            <div
                v-once
                ref="visualization"
                class="visualization-container"
            />
        </template>
    </visualization-controls>

    <download-image
        v-if="svg"
        v-model="downloadImageModalOpen"
        :image="svg"
        filename="icicle"
    />
</template>

<script setup lang="ts">
import useDataColors from "@/composables/useDataColors";
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { useFullscreen } from "@vueuse/core";
import { Icicle as UnipeptIcicle, IcicleSettings, type DataNode, type DataNodeLike, type IcicleCellInfo } from "unipept-visualizations";
import VisualizationControls from "@/components/results/taxonomic/VisualizationControls.vue";
import DownloadImage from "@/components/image/DownloadImage.vue";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";

const props = defineProps<{
    /** The taxonomic tree, where the count of a node is the number of matched proteins. */
    ncbiRoot: DataNodeLike;
    /** Whether the page shows the buttons, through the exposed actions, instead of the bar above the icicle. */
    externalControls?: boolean;
}>();

const controls = useTemplateRef<InstanceType<typeof VisualizationControls>>("controls");
const visualization = useTemplateRef<HTMLDivElement>("visualization");
const icicle = shallowRef<UnipeptIcicle>();

const downloadImageModalOpen = shallowRef(false);
const svg = computed(() => icicle.value?.element.querySelector<SVGSVGElement>(":scope > svg") ?? undefined);

const { isFullscreen, toggle } = useFullscreen(controls);

const draw = () => {
    icicle.value?.destroy();
    if (!visualization.value) {
        return;
    }

    const settings = new IcicleSettings();
    // The size follows the element, which fills the controls: a fixed height on the page, the screen in fullscreen.
    settings.autoResize = "size";
    settings.font = getComputedStyle(visualization.value).fontFamily;
    settings.levelNames = RANKS.map(rank => rank.toUpperCase());
    settings.getLevel = node => RANKS.indexOf(node.data.extra?.rank);
    settings.cellGap = 2;
    settings.groupMaxChildren = 6;
    settings.minNodeSize = 22;
    settings.minLevelSize = 110;
    settings.enableLabelWidths = true;
    settings.formatCount = proteins;
    settings.formatNodeCount = taxa;
    settings.levelsName = "ranks";
    settings.getSecondaryLabel = secondaryLabel;
    settings.colorPalette = useDataColors();

    icicle.value = new UnipeptIcicle(visualization.value, props.ncbiRoot, settings);
};

const reset = () => icicle.value?.reset();

defineExpose({ image: svg, reset, toggleFullscreen: toggle });

watch(() => props.ncbiRoot, draw);
onMounted(draw);
onBeforeUnmount(() => icicle.value?.destroy());
</script>

<script lang="ts">
/** The main ranks, one column each. Nodes with another rank get no cell. */
const RANKS: string[] = [
    NcbiRank.Domain,
    NcbiRank.Kingdom,
    NcbiRank.Phylum,
    NcbiRank.Class,
    NcbiRank.Order,
    NcbiRank.Family,
    NcbiRank.Genus,
    NcbiRank.Species
];

const format = (count: number) => count.toLocaleString("en-US");
const proteins = (count: number) => `${format(count)} ${count === 1 ? "protein" : "proteins"}`;
const taxa = (count: number) => `${format(count)} ${count === 1 ? "taxon" : "taxa"}`;

const secondaryLabel = (node: DataNode, info: IcicleCellInfo): string =>
    info.expandedGroup ? `${format(info.expandedGroup.count)} of ${proteins(node.count)}` : proteins(node.count);
</script>

<style scoped>
.visualization-container {
    width: 100%;
    height: 100%;
}
</style>
