<template>
    <single-peptide-section
        id="taxonomy"
        title="Taxonomy"
        :result="taxonomyLine"
        :view="taxonomySectionView"
    >
        <template #actions="{ compact }">
            <control-switch
                key="switch"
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
                :save="format => saveImage(taxonomyChart?.image, taxonomyView === 'icicle' ? 'icicle' : 'treeview', format)"
            />
            <control-icon-button
                key="reset"
                icon="mdi-restore"
                label="Reset the view"
                @click="taxonomyChart?.reset()"
            />
            <control-icon-button
                key="fullscreen"
                icon="mdi-fullscreen"
                label="Fullscreen"
                @click="taxonomyFullscreen?.toggle()"
            />
        </template>

        <single-peptide-fullscreen
            ref="taxonomyFullscreen"
            title="Taxonomy"
            :hint="taxonomyView === 'icicle' ? ICICLE_HINT : TREE_HINT"
        >
            <template #controls="{ attach }">
                <control-switch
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
                    :save="format => saveImage(taxonomyChart?.image, taxonomyView === 'icicle' ? 'icicle' : 'treeview', format)"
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
                    external-controls
                />
                <treeview
                    v-else
                    ref="taxonomyChart"
                    :ncbi-root="assay.ncbiTree!"
                    :branch-colors="dataColors"
                    external-controls
                />
            </div>
        </single-peptide-fullscreen>

        <template #footer>
            <template v-if="taxonomyView === 'icicle'">
                {{ ICICLE_HINT }}
            </template>
            <template v-else>
                {{ TREE_HINT }}
            </template>
        </template>
    </single-peptide-section>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import useOntologyStore from "@/store/OntologyStore";
import SinglePeptideSection from "@/components/analysis/single/SinglePeptideSection.vue";
import SinglePeptideFullscreen from "@/components/analysis/single/SinglePeptideFullscreen.vue";
import ControlIconButton from "@/components/shared/ControlIconButton.vue";
import ControlImageDownloadMenu from "@/components/shared/ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "@/components/shared/ControlTableDownloadMenu.vue";
import ControlSwitch from "@/components/shared/ControlSwitch.vue";
import Icicle from "@/components/results/taxonomic/Icicle.vue";
import Treeview from "@/components/results/taxonomic/Treeview.vue";
import useDataColors from "@/composables/useDataColors";
import useCsvDownload, { type TableFormat, tableFileName } from "@/composables/useCsvDownload";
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
const taxonomyFullscreen = useTemplateRef<FullscreenActions>("taxonomyFullscreen");

/**
 * The view of the taxonomy card, for its transition. In fullscreen it stays, so that a switch between the icicle and
 * the tree there does not replace the element that fills the screen.
 */
const taxonomySectionView = ref(taxonomyView.value);
watch([taxonomyView, () => taxonomyFullscreen.value?.isFullscreen], ([view, fullscreen]) => {
    if (!fullscreen) {
        taxonomySectionView.value = view;
    }
});

const taxonomyLine = computed(() => taxonomySummary(
    props.assay.proteins.length,
    new Set(props.assay.proteins.map(protein => protein.taxonId)).size,
    getNcbiDefinition(props.assay.lca),
    props.assay.peptideToData?.get(props.assay.peptide)?.cutoffUsed ?? false
));

/**
 * Saves the lineage table: one row per organism of the matched proteins, with the name of its ancestor at each rank.
 */
const downloadLineage = (format: TableFormat) => download(
    lineageTable(props.assay.proteins.map(protein => protein.taxonId), getNcbiDefinition, Object.values(NcbiRank)),
    tableFileName(`unipept_${props.assay.peptide}_lineage_table`, format),
    format.separator
);
</script>
