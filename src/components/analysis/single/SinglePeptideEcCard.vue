<template>
    <single-peptide-section
        id="ec-numbers"
        :result="annotationCounts(annotation.annotated, annotation.rows.length, annotation.term)"
        title="EC numbers"
        :level="3"
        :view="ecView"
    >
        <template
            v-if="annotation.rows.length > 0"
            #actions="{ compact }"
        >
            <control-switch
                key="switch"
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
                    :save="format => saveImage(ecChart?.image, 'treeview', format)"
                />
                <control-icon-button
                    key="reset"
                    icon="mdi-restore"
                    label="Reset the view"
                    @click="ecChart?.reset()"
                />
                <control-icon-button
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
            {{ annotation.line }}.
        </p>
        <single-peptide-fullscreen
            v-else-if="ecView === 'tree'"
            ref="ecFullscreen"
            title="EC numbers"
            :hint="TREE_HINT"
        >
            <template #controls="{ attach }">
                <control-image-download-menu
                    :attach="attach"
                    :image="() => ecChart?.image"
                    :save="format => saveImage(ecChart?.image, 'treeview', format)"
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
                    external-controls
                />
            </div>
        </single-peptide-fullscreen>
        <p
            v-else-if="ecRows.length === 0"
            class="spa-report__empty"
        >
            No EC number matches "{{ ecFilter }}"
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
    </single-peptide-section>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import SinglePeptideSection from "@/components/analysis/single/SinglePeptideSection.vue";
import SinglePeptideFullscreen from "@/components/analysis/single/SinglePeptideFullscreen.vue";
import RankedTermList from "@/components/analysis/single/RankedTermList.vue";
import ControlIconButton from "@/components/shared/ControlIconButton.vue";
import ControlImageDownloadMenu from "@/components/shared/ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "@/components/shared/ControlTableDownloadMenu.vue";
import ControlSwitch from "@/components/shared/ControlSwitch.vue";
import ControlFilterField from "@/components/shared/ControlFilterField.vue";
import Treeview from "@/components/results/taxonomic/Treeview.vue";
import useDataColors from "@/composables/useDataColors";
import useEcTreeProcessor from "@/composables/processing/functional/useEcTreeProcessor";
import { type Annotation, filterRows, useTermTableDownload } from "@/composables/useReportAnnotations";
import useReportCharts, { type ChartActions, type FullscreenActions, TREE_HINT } from "@/composables/useReportCharts";
import { annotationCounts } from "@/logic/utils/SinglePeptideReport";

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
const ecFullscreen = useTemplateRef<FullscreenActions>("ecFullscreen");
const ecFilter = ref("");
const ecRows = computed(() => filterRows(props.annotation.rows, ecFilter.value));

watch(() => props.assay.ecTable, table => table && processEcTree(table), { immediate: true });
</script>
