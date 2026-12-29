<template>
    <control-image-download-menu
        :image="image"
        :save="format => saveImage(image(), `unipept_${name}`, format)"
        label="Download the figure"
    />
</template>

<script setup lang="ts">
import ControlImageDownloadMenu from "@/components/shared/controls/ControlImageDownloadMenu.vue";
import useReportCharts from "@/composables/useReportCharts";
import { figureSvg } from "@/logic/utils/FigureSvg";

/** The download button of a figure in a card. The file has what the page shows, with its legend. */
const props = defineProps<{
    /** The part of the page that is the figure. */
    figure: () => HTMLElement | null;
    /** The name of the file, without the extension. */
    name: string;
}>();

const { saveImage } = useReportCharts();

/** There is no image while a part of the figure is loading, or when that failed. */
const image = () => {
    const figure = props.figure();
    return figure && !figure.querySelector("[role=progressbar], [role=alert]") ? figureSvg(figure) : undefined;
};
</script>
