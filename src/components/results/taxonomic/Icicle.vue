<template>
    <div
        ref="visualization"
        class="visualization-container"
    />
</template>

<script setup lang="ts">
import useDataColors from "@/composables/useDataColors";
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from "vue";
import { Icicle as UnipeptIcicle, IcicleSettings, type DataNode, type DataNodeLike, type IcicleCellInfo } from "unipept-visualizations";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import { formatNumber, proteinCount } from "@/logic/utils/Formatting";

const props = defineProps<{
    /** The taxonomic tree, where the count of a node is the number of matched proteins. */
    ncbiRoot: DataNodeLike;
}>();

const visualization = useTemplateRef<HTMLDivElement>("visualization");
const icicle = shallowRef<UnipeptIcicle>();

const svg = computed(() => icicle.value?.element.querySelector<SVGSVGElement>(":scope > svg") ?? undefined);

const draw = () => {
    icicle.value?.destroy();
    if (!visualization.value) {
        return;
    }

    const settings = new IcicleSettings();
    // The size follows the element, which fills its box: a fixed height on the page, the screen in fullscreen.
    settings.autoResize = "size";
    settings.font = getComputedStyle(visualization.value).fontFamily;
    settings.levelNames = RANKS.map(rank => rank.toUpperCase());
    settings.getLevel = node => RANKS.indexOf(node.data.extra?.rank);
    settings.cellGap = 2;
    settings.groupMaxChildren = 6;
    settings.minNodeSize = 22;
    settings.minLevelSize = 110;
    settings.enableLabelWidths = true;
    settings.formatCount = proteinCount;
    settings.formatNodeCount = taxa;
    settings.levelsName = "ranks";
    settings.getSecondaryLabel = secondaryLabel;
    settings.colorPalette = useDataColors();

    icicle.value = new UnipeptIcicle(visualization.value, props.ncbiRoot, settings);
};

const reset = () => icicle.value?.reset();

defineExpose({ image: svg, reset });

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

const taxa = (count: number) => `${formatNumber(count)} ${count === 1 ? "taxon" : "taxa"}`;

const secondaryLabel = (node: DataNode, info: IcicleCellInfo): string =>
    info.expandedGroup ? `${formatNumber(info.expandedGroup.count)} of ${proteinCount(node.count)}` : proteinCount(node.count);
</script>

<style scoped>
.visualization-container {
    width: 100%;
    height: 100%;
}
</style>
