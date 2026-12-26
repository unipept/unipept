<template>
    <report-card
        id="taxonomy"
        title="Taxonomy"
        :result="taxonomyLine"
        :view="taxonomyCardView"
    >
        <template #actions="{ compact }">
            <control-segments
                key="segments"
                v-model="taxonomyView"
                :items="TAXONOMY_VIEWS"
                :collapsed="compact"
                aria-label="View of the taxonomy"
            />
            <control-table-download-menu
                v-if="taxonomyView === 'icicle'"
                key="download-lineage"
                label="Download the lineage table"
                :save="downloadLineage"
            />
            <control-image-download-menu
                key="download-image"
                :image="() => taxonomyChart?.image"
                :save="saveChart"
            />
            <control-icon-button
                key="reset"
                icon="mdi-restore"
                label="Reset the view"
                @click="taxonomyChart?.reset()"
            />
            <control-icon-button
                v-if="hasFullscreen"
                key="fullscreen"
                icon="mdi-fullscreen"
                label="Fullscreen"
                @click="taxonomyFullscreen?.toggle()"
            />
        </template>

        <fullscreen-box
            ref="taxonomyFullscreen"
            title="Taxonomy"
            :hint="hint"
        >
            <template #controls="{ attach }">
                <control-segments
                    v-model="taxonomyView"
                    :items="TAXONOMY_VIEWS"
                    aria-label="View of the taxonomy"
                />
                <control-table-download-menu
                    v-if="taxonomyView === 'icicle'"
                    :attach="attach"
                    label="Download the lineage table"
                    :save="downloadLineage"
                />
                <control-image-download-menu
                    :attach="attach"
                    :image="() => taxonomyChart?.image"
                    :save="saveChart"
                />
                <control-icon-button
                    icon="mdi-restore"
                    label="Reset the view"
                    @click="taxonomyChart?.reset()"
                />
            </template>
            <div class="spa-report__chart">
                <icicle
                    v-if="taxonomyView === 'icicle'"
                    ref="taxonomyChart"
                    :ncbi-root="assay.ncbiTree!"
                />
                <treeview
                    v-else
                    ref="taxonomyChart"
                    :ncbi-root="assay.ncbiTree!"
                    :branch-colors="dataColors"
                    :unit="['protein', 'proteins']"
                    external-controls
                />
            </div>
        </fullscreen-box>

        <template #footer>
            {{ hint }}
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import { useFullscreen } from "@vueuse/core";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import useOntologyStore from "@/store/OntologyStore";
import ReportCard from "@/components/shared/ReportCard.vue";
import FullscreenBox from "@/components/shared/FullscreenBox.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import ControlImageDownloadMenu from "@/components/shared/controls/ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "@/components/shared/controls/ControlTableDownloadMenu.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import Icicle from "@/components/results/taxonomic/Icicle.vue";
import Treeview from "@/components/results/taxonomic/Treeview.vue";
import useDataColors from "@/composables/useDataColors";
import useCsvDownload, { type TableFormat, tableFileName } from "@/composables/useCsvDownload";
import type { ImageFormat } from "@/composables/useImageDownload";
import useReportCharts, { type ChartActions, type FullscreenActions, TREE_HINT } from "@/composables/useReportCharts";
import { lineageTable, taxonomySummary } from "@/logic/utils/SinglePeptideReport";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";

/**
 * The Taxonomy card of the single peptide report: the organisms of the matched proteins as an icicle or a tree, which
 * can fill the screen, with the downloads of the image and, for the icicle, of the lineage table.
 */
const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

const TAXONOMY_VIEWS: { value: "icicle" | "tree", title: string }[] = [
    { value: "icicle", title: "Icicle" },
    { value: "tree", title: "Tree" }
];

/** How to use the icicle, on the page and in fullscreen, where Escape leaves fullscreen. */
const ICICLE_HINT = "Click a cell to zoom in. Click the first column or right-click to zoom out.";

const { getNcbiDefinition } = useOntologyStore();
const { download } = useCsvDownload();
const { saveImage } = useReportCharts();

const taxonomyChart = useTemplateRef<ChartActions>("taxonomyChart");

/** The colours of the branches of the trees, the same as those of the icicle. */
const dataColors = useDataColors();
const taxonomyView = ref<"icicle" | "tree">("icicle");
const hint = computed(() => taxonomyView.value === "icicle" ? ICICLE_HINT : TREE_HINT);
const { isSupported: hasFullscreen } = useFullscreen();
const taxonomyFullscreen = useTemplateRef<FullscreenActions>("taxonomyFullscreen");

/**
 * The view of the taxonomy card, for its transition. In fullscreen it stays, so that a switch between the icicle and
 * the tree there does not replace the element that fills the screen.
 */
const taxonomyCardView = ref(taxonomyView.value);
watch([taxonomyView, () => taxonomyFullscreen.value?.isFullscreen], ([view, fullscreen]) => {
    if (!fullscreen) {
        taxonomyCardView.value = view;
    }
});

const taxonomyLine = computed(() => taxonomySummary(
    props.assay.proteins.length,
    new Set(props.assay.proteins.map(protein => protein.taxonId)).size,
    getNcbiDefinition(props.assay.lca),
    props.assay.cutoffUsed
));

/** Saves the image of the chart that is shown. */
const saveChart = (format: ImageFormat) => saveImage(
    taxonomyChart.value?.image,
    `unipept_${props.assay.peptide}_taxonomy_${taxonomyView.value}`,
    format
);

/**
 * Saves the lineage table: one row per organism of the matched proteins, with the name of its ancestor at each rank.
 */
const downloadLineage = (format: TableFormat) => download(
    lineageTable(props.assay.proteins.map(protein => protein.taxonId), getNcbiDefinition, Object.values(NcbiRank)),
    tableFileName(`unipept_${props.assay.peptide}_lineage_table`, format),
    format.separator
);
</script>
