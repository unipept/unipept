<template>
    <control-download-menu
        :choices="choices"
        :save="choice => save(choice.format)"
        :label="label"
        :attach="attach"
        icon="unipept:image-download"
    />
</template>

<script setup lang="ts">
import ControlDownloadMenu from "@/components/shared/controls/ControlDownloadMenu.vue";
import { type ImageChoice, type ImageFormat, imageChoices, imageSize } from "@/composables/useImageDownload";

/**
 * A download button with a menu of image formats: an SVG, a PNG as shown and a PNG of high resolution, with the size
 * of each PNG as the image is when the menu opens.
 */
const props = withDefaults(defineProps<{
    /** The image to save, as it is on the page when the menu opens. */
    image: () => Element | undefined;
    /** Saves the image in a format. */
    save: (format: ImageFormat) => Promise<unknown>;
    label?: string;
    /** The element that holds the menu, such as an element in fullscreen, instead of the body of the page. */
    attach?: Element;
}>(), {
    label: "Download as image",
    attach: undefined
});

const choices = (): ImageChoice[] => {
    const image = props.image();
    const { width, height } = image ? imageSize(image) : { width: 0, height: 0 };
    return imageChoices(width, height);
};
</script>
