<template>
    <v-dialog
        v-model="dialogOpen"
        width="80%"
    >
        <v-unipept-card class="bg-mainBody">
            <v-card-title class="d-flex align-center">
                <h2>Export image</h2>
                <v-spacer />
                <v-btn
                    icon="mdi-close"
                    variant="plain"
                    @click="closeDialog"
                />
            </v-card-title>
            <v-card-text>
                <div class="d-flex justify-center">
                    <v-card
                        class="pa-2"
                        width="60%"
                        style="max-height: 400px;"
                        variant="outlined"
                    >
                        <v-img
                            v-if="imageDataUrl"
                            :src="imageDataUrl"
                            max-width="100%"
                            max-height="100%"
                        />
                        <p
                            v-else-if="previewError"
                            class="ma-0 pa-2 text-medium-emphasis"
                        >
                            {{ previewError }}
                        </p>
                    </v-card>
                </div>

                <div class="d-flex justify-center flex-column">
                    <v-select
                        v-model="selectedFormat"
                        :items="supportedFormats"
                        color="primary"
                        class="mt-5"
                        density="compact"
                        variant="outlined"
                        label="Image format"
                        hide-details
                    />

                    <v-select
                        v-if="selectedFormat === Format.PNG.valueOf()"
                        v-model="selectedScalingFactor"
                        :items="scalingFactors"
                        color="primary"
                        class="mt-2"
                        density="compact"
                        variant="outlined"
                        label="Scaling factor"
                        hide-details
                    />

                    <span v-if="selectedFormat === Format.PNG.valueOf()">
                        The resulting image will have a resolution of <b>{{ resolution.width }} x {{ resolution.height }}</b> pixels.
                    </span>
                </div>
                <v-btn
                    class="mt-5 float-right"
                    color="primary"
                    variant="tonal"
                    text="Download"
                    prepend-icon="mdi-download"
                    :disabled="!imageAvailable"
                    @click="download"
                />
            </v-card-text>
        </v-unipept-card>
    </v-dialog>
</template>

<script setup lang="ts">
import {computed, ref, watch} from "vue";
import useSvgDownload from "@/composables/useSvgDownload";
import usePngDownload from "@/composables/usePngDownload";
import {toSvg} from "html-to-image";
import {svgDataUrl} from "@/logic/utils/SvgImage";

const { downloadSvg, downloadHtmlAsSvg } = useSvgDownload();
const { downloadPng, downloadDomPng } = usePngDownload();

const dialogOpen = defineModel<boolean>();

const {
    image,
    filename
} = defineProps<{
    image: SVGElement | HTMLElement;
    filename: string
}>();

const selectedFormat = ref(Format.SVG.valueOf());
const selectedScalingFactor = ref(ScalingFactor.Hundred);
const imageDataUrl = ref<string>("");
/** Why there is no preview, or empty while there is one or while it is built. */
const previewError = ref<string>("");

/** Whether the image was on the page when the dialog opened, so that it can be exported. */
const imageAvailable = ref(true);

const supportedFormats = computed(() => {
    return [ Format.SVG.valueOf(), Format.PNG.valueOf() ];
})

const resolution = computed(() => {
    let width: number;
    let height: number;

    if (image instanceof SVGSVGElement) {
        width = image.viewBox.baseVal.width;
        height = image.viewBox.baseVal.height;
    } else {
        width = image.clientWidth;
        height = image.clientHeight;
    }

    const factor = scalingFactorToNumber(selectedScalingFactor.value);

    return {
        width: Math.ceil(width * factor),
        height: Math.ceil(height * factor)
    }
})

const download = async () => {
    if (image instanceof HTMLElement && selectedFormat.value === Format.SVG.valueOf()) {
        await downloadHtmlAsSvg(image, `${filename}.svg`);
    } else if (image instanceof HTMLElement) {
        await downloadDomPng(image, `${filename}.png`, scalingFactorToNumber(selectedScalingFactor.value));
    } else if (selectedFormat.value === Format.SVG.valueOf()) {
        await downloadSvg(image, `${filename}.svg`);
    } else {
        await downloadPng(image, `${filename}.png`, scalingFactorToNumber(selectedScalingFactor.value));
    }
    dialogOpen.value = false;
};

const closeDialog = async () => {
    dialogOpen.value = false;
}

/**
 * Builds the preview of the image as it is now, each time the dialog opens or the image changes while it is open. An
 * image that is not on the page, or that cannot be read, gets a message instead of a preview.
 */
const updatePreview = async () => {
    imageDataUrl.value = "";
    previewError.value = "";
    imageAvailable.value = !!image && image.isConnected;
    if (!imageAvailable.value) {
        previewError.value = "The image is not on the page, so it cannot be exported. Close this dialog and try again.";
        return;
    }
    try {
        let svgString: string;
        if (image instanceof HTMLElement) {
            // html-to-image gives an SVG data URL with the document URI-encoded
            const htmlAsSvg = await toSvg(image, { skipFonts: true });
            svgString = decodeURIComponent(htmlAsSvg.split(",")[1]);
        } else {
            svgString = new XMLSerializer().serializeToString(image);
        }
        imageDataUrl.value = svgDataUrl(svgString);
    } catch {
        previewError.value = "The preview of this image cannot be shown, but the image can still be downloaded.";
    }
};

watch([dialogOpen, () => image], ([open]) => {
    if (open) {
        updatePreview();
    }
});
</script>

<script lang="ts">
export enum Format {
    SVG = 'SVG',
    PNG = 'PNG'
}

enum ScalingFactor {
    Fifty = '50%',
    Hundred = '100%',
    TwoHundred = '200%',
    FourHundred = '400%',
    EightHundred = '800%'
}

const scalingFactors = Object.values(ScalingFactor);

const scalingFactorToNumber = (scalingFactor: ScalingFactor): number => {
    switch (scalingFactor) {
        case ScalingFactor.Fifty: return 0.5;
        case ScalingFactor.Hundred: return 1;
        case ScalingFactor.TwoHundred: return 2;
        case ScalingFactor.FourHundred: return 4;
        case ScalingFactor.EightHundred: return 8;
    }
};
</script>

<style scoped>

</style>
