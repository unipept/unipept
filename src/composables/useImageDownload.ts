import { formatNumber } from "@/logic/utils/Formatting";
import useDownloadMenu, { type DownloadChoice } from "@/composables/useDownloadMenu";

/** A format of an image download: an SVG, or a PNG at a scale of the image as shown. */
export type ImageFormat = { type: "svg" } | { type: "png", scale: number };

/** A choice of the download menu of an image, with its format. */
export interface ImageChoice extends DownloadChoice {
    format: ImageFormat;
}

/** The scale of the high resolution PNG. */
export const HIGH_RESOLUTION = 4;

/** The size of an image as shown: the view box of an SVG, or the size of another element. */
export function imageSize(image: Element): { width: number, height: number } {
    if (image instanceof SVGSVGElement && image.viewBox.baseVal && image.viewBox.baseVal.width > 0) {
        return { width: image.viewBox.baseVal.width, height: image.viewBox.baseVal.height };
    }
    return { width: image.clientWidth, height: image.clientHeight };
}

/**
 * The choices for an image of the given size: an SVG, a PNG as shown and a PNG of high resolution. A line separates the
 * vector image from the PNG images.
 */
export function imageChoices(width: number, height: number): ImageChoice[] {
    const pixels = (scale: number) =>
        `${formatNumber(Math.ceil(width * scale))} × ${formatNumber(Math.ceil(height * scale))} pixels`;
    return [
        { key: "svg", title: "SVG", subtitle: "Vector image, can be edited", format: { type: "svg" } },
        { key: "png", title: "PNG", subtitle: pixels(1), dividerBefore: true, format: { type: "png", scale: 1 } },
        {
            key: "png-high",
            title: "PNG, high resolution",
            subtitle: pixels(HIGH_RESOLUTION),
            format: { type: "png", scale: HIGH_RESOLUTION }
        }
    ];
}

/** Saves an image in a format, one at a time, as useDownloadMenu does for any file. */
export default function useImageDownload(save: (format: ImageFormat) => Promise<unknown>) {
    return useDownloadMenu(save);
}
