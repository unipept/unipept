import useSvgDownload from "@/composables/useSvgDownload";
import usePngDownload from "@/composables/usePngDownload";
import type { ImageFormat } from "@/composables/useImageDownload";

/** The actions of a chart, which the buttons in the header of its card call. */
export interface ChartActions {
    /** The SVG of the chart, for a download. */
    image: SVGSVGElement | undefined;
    reset(): void;
}

/** A visualisation that can fill the screen. */
export interface FullscreenActions {
    toggle(): void;
    isFullscreen: boolean;
}

export const TREE_HINT = "Scroll to zoom and drag to move the tree. Click a node to open or close it. Right-click a node to "
    + "make it the root.";

/** The image download of the charts of the single peptide report. */
export default function useReportCharts() {
    const { downloadSvg } = useSvgDownload();
    const { downloadPng } = usePngDownload();

    /** Saves the SVG of a chart as an SVG or a PNG file with the given name. */
    const saveImage = async (image: SVGSVGElement | undefined, filename: string, format: ImageFormat) => {
        if (!image) {
            throw new Error("The chart has no image.");
        }
        if (format.type === "svg") {
            await downloadSvg(image, `${filename}.svg`);
        } else {
            await downloadPng(image, `${filename}.png`, format.scale);
        }
    };

    return { saveImage };
}
