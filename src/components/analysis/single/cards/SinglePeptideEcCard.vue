<template>
    <report-card
        :id="annotation.slug"
        :result="annotation.counts"
        :title="annotation.title"
        :level="3"
        :view="ecView"
    >
        <template
            v-if="annotation.rows.length > 0"
            #actions="{ compact }"
        >
            <control-segments
                key="segments"
                v-model="ecView"
                :items="EC_VIEWS"
                :collapsed="compact"
                aria-label="View of the EC numbers"
            />
            <template v-if="ecView === 'table'">
                <control-filter-field
                    key="filter"
                    v-model="ecFilter"
                    aria-label="Filter the EC numbers"
                />
                <control-table-download-menu
                    key="csv"
                    :save="format => downloadTable(assay.peptide, annotation, ecRows, format)"
                />
            </template>
            <template v-else>
                <control-image-download-menu
                    key="download-image"
                    :image="() => ecChart?.image"
                    :save="saveChart"
                />
                <control-icon-button
                    key="reset"
                    icon="mdi-restore"
                    label="Reset the view"
                    @click="ecChart?.reset()"
                />
                <control-icon-button
                    v-if="hasFullscreen"
                    key="fullscreen"
                    icon="mdi-fullscreen"
                    label="Fullscreen"
                    @click="ecFullscreen?.toggle()"
                />
            </template>
        </template>

        <p
            v-if="annotation.rows.length === 0"
            class="spa-report__empty"
        >
            {{ annotation.empty }}
        </p>
        <fullscreen-box
            v-else-if="ecView === 'tree'"
            ref="ecFullscreen"
            :title="annotation.title"
            :hint="TREE_HINT"
        >
            <template #controls="{ attach }">
                <control-image-download-menu
                    :attach="attach"
                    :image="() => ecChart?.image"
                    :save="saveChart"
                />
                <control-icon-button
                    icon="mdi-restore"
                    label="Reset the view"
                    @click="ecChart?.reset()"
                />
            </template>
            <div class="spa-report__chart">
                <treeview
                    v-if="ecRoot"
                    ref="ecChart"
                    :ncbi-root="ecRoot"
                    :branch-colors="dataColors"
                    :unit="['annotation', 'annotations']"
                    external-controls
                />
            </div>
        </fullscreen-box>
        <p
            v-else-if="ecRows.length === 0"
            class="spa-report__empty"
        >
            No EC number in this list matches "{{ ecFilter }}"
        </p>
        <ranked-term-list
            v-else
            :terms="ecRows"
        />

        <template
            v-if="annotation.rows.length > 0 && ecView === 'tree'"
            #footer
        >
            {{ TREE_HINT }}
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { useFullscreen } from "@vueuse/core";
import { ShareableMap } from "shared-memory-datastructures";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import ReportCard from "@/components/shared/ReportCard.vue";
import FullscreenBox from "@/components/shared/FullscreenBox.vue";
import RankedTermList from "@/components/analysis/single/parts/RankedTermList.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import ControlImageDownloadMenu from "@/components/shared/controls/ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "@/components/shared/controls/ControlTableDownloadMenu.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import Treeview from "@/components/results/taxonomic/Treeview.vue";
import useDataColors from "@/composables/useDataColors";
import useEcTreeProcessor from "@/composables/processing/functional/useEcTreeProcessor";
import { type Annotation, filterRows, useTermTableDownload } from "@/composables/useReportAnnotations";
import type { ImageFormat } from "@/composables/useImageDownload";
import useReportCharts, { type ChartActions, type FullscreenActions, TREE_HINT } from "@/composables/useReportCharts";
import CountTable from "@/logic/processors/CountTable";

/**
 * The EC numbers card of the single peptide report: the numbers as a ranked list with a filter, or as a tree that can
 * fill the screen.
 */
const props = defineProps<{
    annotation: Annotation;
    assay: PeptideAnalysisStore;
}>();

const EC_VIEWS: { value: "table" | "tree", title: string }[] = [
    { value: "table", title: "Table" },
    { value: "tree", title: "Tree" }
];

const { downloadTable } = useTermTableDownload();
const { saveImage } = useReportCharts();
const { root: ecRoot, process: processEcTree } = useEcTreeProcessor();

/** The colours of the branches of the tree, the same as those of the icicle. */
const dataColors = useDataColors();

const ecView = ref<"table" | "tree">("table");
const ecChart = useTemplateRef<ChartActions>("ecChart");
const { isSupported: hasFullscreen } = useFullscreen();
const ecFullscreen = useTemplateRef<FullscreenActions>("ecFullscreen");
const ecFilter = ref("");
const ecRows = computed(() => filterRows(props.annotation.rows, ecFilter.value));

/** Saves the image of the tree. */
const saveChart = (format: ImageFormat) =>
    saveImage(ecChart.value?.image, `unipept_${props.assay.peptide}_ec_tree`, format);

/** The tree has the number of matched proteins that have each number. */
watch(() => props.annotation.rows, rows => {
    const counts = new ShareableMap<string, number>();
    rows.forEach(row => counts.set(row.id, row.count));
    processEcTree(new CountTable(counts));
}, { immediate: true });
</script>
