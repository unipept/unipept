<template>
    <figure class="spa-go-chart">
        <p
            v-if="thumb.failed"
            class="spa-go-chart__unavailable"
        >
            The QuickGO chart is not available
        </p>
        <button
            v-else
            ref="thumbButton"
            type="button"
            class="spa-go-chart__thumb"
            aria-label="Enlarge the QuickGO chart"
            @click="open = true"
        >
            <img
                v-if="thumb.url"
                class="spa-go-chart__thumb-image"
                :src="thumb.url"
                alt=""
                @error="thumb.failed = true"
            >
            <v-progress-circular
                v-else
                class="spa-go-chart__spinner"
                color="var(--docs-text-muted)"
                indeterminate
                size="20"
                width="2"
            />
        </button>
        <figcaption v-if="!thumb.failed">
            QuickGO chart of the top terms
        </figcaption>

        <v-dialog
            v-model="open"
            max-width="720"
            scrollable
            content-class="spa-go-chart__overlay"
            :aria-labelledby="titleId"
            @after-enter="focusClose(); fit()"
            @after-leave="thumbButton?.focus()"
        >
            <div
                ref="dialog"
                class="spa-go-chart__dialog"
            >
                <header
                    ref="head"
                    class="spa-go-chart__head"
                >
                    <div class="spa-go-chart__heading">
                        <h2
                            :id="titleId"
                            class="spa-go-chart__title"
                        >
                            GO term chart
                        </h2>
                        <p class="spa-go-chart__subtitle">
                            {{ goChartSubtitle(namespace, top.length) }}
                        </p>
                    </div>
                    <div class="spa-go-chart__tools">
                        <control-download-menu
                            :choices="choices"
                            :save="download"
                            label="Download as image"
                            icon="unipept:image-download"
                            :disabled="!chart.blob"
                            :attach="dialog ?? undefined"
                        />
                        <v-btn
                            ref="closeButton"
                            class="spa-go-chart__close"
                            variant="text"
                            icon
                            aria-label="Close"
                            @click="open = false"
                        >
                            <v-icon
                                icon="mdi-close"
                                size="20"
                            />
                        </v-btn>
                    </div>
                </header>

                <div
                    ref="body"
                    class="spa-go-chart__body"
                >
                    <div class="spa-go-chart__panel">
                        <p
                            v-if="chart.failed"
                            class="spa-go-chart__unavailable"
                        >
                            The QuickGO chart is not available.
                            <a
                                class="docs-link"
                                :href="quickGoUrl(codes)"
                                target="_blank"
                                rel="noopener"
                            >Open in QuickGO</a>
                        </p>
                        <img
                            v-else-if="chart.url"
                            ref="image"
                            class="spa-go-chart__image"
                            :style="imageHeight === undefined ? undefined : { maxHeight: `${imageHeight}px` }"
                            :src="chart.url"
                            :alt="`QuickGO chart of ${top.map(term => term.name).join(', ')} and their ancestors`"
                            @load="chart.size = sizeOf($event); fit()"
                            @error="chart.failed = true"
                        >
                        <v-progress-circular
                            v-else
                            class="spa-go-chart__spinner"
                            color="var(--docs-text-muted)"
                            indeterminate
                            size="24"
                            width="2"
                        />
                    </div>

                    <ul class="spa-go-chart__terms">
                        <li
                            v-for="term of top"
                            :key="term.id"
                            class="spa-go-chart__term"
                        >
                            <a
                                class="docs-link docs-row__code"
                                :href="term.url"
                                target="_blank"
                                rel="noreferrer"
                            >{{ term.code }}</a>
                            <span class="spa-go-chart__name">{{ term.name }}</span>
                            <span class="spa-go-chart__count">
                                {{ formatNumber(term.count) }} {{ term.count === 1 ? "protein" : "proteins" }}
                            </span>
                        </li>
                    </ul>
                </div>

                <footer
                    ref="foot"
                    class="spa-go-chart__foot"
                >
                    <span>Chart by QuickGO, EMBL-EBI</span>
                    <a
                        class="docs-link"
                        :href="quickGoUrl(codes)"
                        target="_blank"
                        rel="noopener"
                    >Open in QuickGO</a>
                </footer>
            </div>
        </v-dialog>
    </figure>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, useId, useTemplateRef, watch } from "vue";
import { useEventListener, useResizeObserver } from "@vueuse/core";
import ControlDownloadMenu from "@/components/shared/ControlDownloadMenu.vue";
import type { DownloadChoice } from "@/composables/useDownloadMenu";
import useQuickGo from "@/composables/communication/quick-go/useQuickGo";
import useBlobDownload from "@/composables/useBlobDownload";
import { formatNumber } from "@/logic/utils/Formatting";
import { goChartFileName, goChartSubtitle, quickGoChartUrl, quickGoUrl } from "@/logic/utils/SinglePeptideReport";
import "@/styles/docs.css";

/** A GO term of the chart. */
export interface GoChartTerm {
    id: string;
    code: string;
    name: string;
    /** The number of matched proteins with the term. */
    count: number;
    /** The page of the term, where the GO tags of the report link to. */
    url: string;
}

/** An image of QuickGO: its file, an object URL for it, its size once shown, and whether it could not be loaded. */
interface ChartImage {
    blob: Blob | undefined;
    url: string;
    size: { width: number, height: number } | undefined;
    failed: boolean;
}

/**
 * The QuickGO chart of the most frequent GO terms of a namespace: a small chart that is a button, and a dialog with the
 * large chart and its key, the terms, a download of the PNG and a link to QuickGO. The charts come from the QuickGO
 * server; the large one is asked for when the dialog opens for the first time.
 */
const props = withDefaults(defineProps<{
    /** The terms of the namespace, most proteins first. */
    terms: GoChartTerm[];
    /** The name of the namespace in sentence case, such as "Biological process". */
    namespace: string;
    peptide: string;
    /** The number of terms in the chart. */
    size?: number;
}>(), {
    size: 3
});

const quickGo = useQuickGo();
const { saveBlobAs } = useBlobDownload();

const titleId = useId();
const open = ref(false);
const thumbButton = useTemplateRef<HTMLButtonElement>("thumbButton");
const closeButton = useTemplateRef<{ $el: HTMLElement }>("closeButton");

const top = computed(() => props.terms.slice(0, props.size));
const codes = computed(() => top.value.map(term => term.id));

const dialog = useTemplateRef<HTMLElement>("dialog");
const head = useTemplateRef<HTMLElement>("head");
const body = useTemplateRef<HTMLElement>("body");
const foot = useTemplateRef<HTMLElement>("foot");
const image = useTemplateRef<HTMLImageElement>("image");

/** The space between the dialog and the edges of the window, above and below. */
const DIALOG_MARGIN = 16;
/** The least height of the large chart: below it, the chart keeps this height and the body of the dialog scrolls. */
const MIN_CHART_HEIGHT = 240;

/**
 * The largest height of the large chart, so that the whole dialog fits in the window without a scroll: the height of
 * the window, less the margins and everything in the dialog besides the chart, measured as laid out (the header and
 * the term rows can wrap). The chart keeps its aspect ratio and is never larger than its file.
 */
const imageHeight = ref<number>();
const fit = () => {
    if (!dialog.value || !head.value || !body.value || !foot.value || !image.value) {
        return;
    }
    const borders = dialog.value.offsetHeight - dialog.value.clientHeight;
    const content = head.value.offsetHeight + body.value.scrollHeight + foot.value.offsetHeight + borders;
    const others = content - image.value.getBoundingClientRect().height;
    imageHeight.value = Math.max(MIN_CHART_HEIGHT, Math.floor(window.innerHeight - 2 * DIALOG_MARGIN - others));
};
useEventListener(window, "resize", fit);
useResizeObserver([head, foot], fit);

const empty = (): ChartImage => ({ blob: undefined, url: "", size: undefined, failed: false });
const thumb = reactive<ChartImage>(empty());
const chart = reactive<ChartImage>(empty());

const clear = (image: ChartImage) => {
    if (image.url) {
        URL.revokeObjectURL(image.url);
    }
    Object.assign(image, empty());
};

/** Loads an image of the current terms, unless the terms change in the meantime. */
const load = async (image: ChartImage, key: boolean) => {
    const asked = codes.value.join(",");
    let blob: Blob | undefined;
    try {
        blob = await quickGo.process(quickGoChartUrl(codes.value, key));
    } catch {
        blob = undefined;
    }
    if (asked !== codes.value.join(",")) {
        return;
    }
    if (!blob || !blob.type.startsWith("image/")) {
        image.failed = true;
        return;
    }
    image.blob = blob;
    image.url = URL.createObjectURL(blob);
};

watch(() => codes.value.join(","), joined => {
    clear(thumb);
    clear(chart);
    if (joined) {
        load(thumb, false);
        if (open.value) {
            load(chart, true);
        }
    }
}, { immediate: true });

watch(open, value => {
    if (value && codes.value.length > 0 && !chart.blob && !chart.failed) {
        load(chart, true);
    }
});

onBeforeUnmount(() => {
    clear(thumb);
    clear(chart);
});

const focusClose = () => closeButton.value?.$el.focus();

const sizeOf = (event: Event) => {
    const image = event.target as HTMLImageElement;
    return { width: image.naturalWidth, height: image.naturalHeight };
};

/** QuickGO draws the chart as a PNG only: one choice, with the size of the large chart once it is loaded. */
const choices = (): DownloadChoice[] => [{
    key: "png",
    title: "PNG",
    subtitle: chart.size
        ? `${formatNumber(chart.size.width)} × ${formatNumber(chart.size.height)} pixels`
        : undefined
}];

const download = async () => {
    if (chart.blob) {
        await saveBlobAs(chart.blob, goChartFileName(props.peptide, props.namespace));
    }
};
</script>

<style scoped>
.spa-go-chart {
    width: 100%;
    margin: 0;
}

.spa-go-chart figcaption {
    margin-top: 6px;
    font-size: 12px;
    line-height: 1.4;
    color: var(--docs-text-muted);
    text-align: center;
}

/* The small chart is a button: a light border, grey on hover, and the focus outline of the controls. */
.spa-go-chart__thumb {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 120px;
    padding: 6px;
    border: 1px solid var(--docs-border);
    border-radius: var(--docs-control-radius);
    background: var(--docs-surface);
    cursor: zoom-in;
    transition: background-color 0.15s;
}

.spa-go-chart__thumb:hover {
    background: var(--docs-surface-hover);
}

.spa-go-chart__thumb:focus-visible {
    outline: 2px solid rgb(var(--v-theme-secondary));
    outline-offset: 2px;
}

.spa-go-chart__thumb-image {
    display: block;
    max-width: 100%;
    max-height: 220px;
    margin: 0 auto;
}

.spa-go-chart__unavailable {
    margin: 0 !important;
    padding: 12px 0;
    font-size: 13px;
    color: var(--docs-text-muted) !important;
    text-align: center;
}

.spa-go-chart__dialog {
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 32px);
    overflow: hidden;
    border: 1px solid var(--docs-border);
    border-radius: 8px;
    background: var(--docs-surface);
    box-shadow: 0 8px 24px rgb(var(--docs-shadow) / 12%);
    color: var(--docs-text);
}

.spa-go-chart__head {
    display: flex;
    flex: none;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 12px 12px 20px;
    border-bottom: 1px solid var(--docs-border);
}

.spa-go-chart__heading {
    min-width: 0;
}

.spa-go-chart__title {
    margin: 0;
    font-size: 17px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--docs-text-strong);
}

.spa-go-chart__subtitle {
    margin: 0 !important;
    font-size: 13px;
    line-height: 1.4;
    color: var(--docs-text-muted) !important;
}

.spa-go-chart__tools {
    display: flex;
    flex: none;
    gap: 4px;
}

.spa-go-chart__close {
    width: var(--docs-control-height);
    height: var(--docs-control-height);
    border-radius: var(--docs-control-radius);
    color: var(--docs-text-muted);
}

.spa-go-chart__body {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-height: 0;
    padding: 20px;
    overflow-y: auto;
}

/*
 * The chart is an image with fixed light colours: it stays on white, also in a dark theme. The panel keeps the height
 * of the chart, which is limited to fit the window (see `fit`), so that the panel is never squeezed below its chart.
 */
.spa-go-chart__panel {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    min-height: 160px;
    padding: 12px;
    border: 1px solid var(--docs-border);
    border-radius: 6px;
    background: #ffffff;
}

.spa-go-chart__image {
    display: block;
    width: auto;
    max-width: 100%;
    height: auto;
}

.spa-go-chart__terms {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
}

.spa-go-chart__term {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 10px;
}

.spa-go-chart__name {
    overflow-wrap: anywhere;
}

.spa-go-chart__count {
    color: var(--docs-text-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.spa-go-chart__foot {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    padding: 12px 20px;
    border-top: 1px solid var(--docs-border);
    font-size: 13px;
    color: var(--docs-text-muted);
}
</style>

<style>
/* The dialog keeps 16 pixels from the edges of the window. */
.v-dialog > .spa-go-chart__overlay {
    width: calc(100% - 32px);
    max-width: min(720px, calc(100% - 32px)) !important;
    max-height: calc(100% - 32px);
    margin: 16px;
}
</style>
