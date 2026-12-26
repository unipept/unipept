<template>
    <report-card
        id="proteins"
        title="Matched proteins"
        :result="proteinLine"
    >
        <template #actions>
            <control-filter-field
                key="filter"
                v-model="proteinFilter"
                aria-label="Filter the matched proteins"
            />
            <control-table-download-menu
                key="csv"
                :save="downloadProteins"
            />
        </template>

        <matched-protein-list
            ref="proteinList"
            :filter="proteinFilter"
            :assay="assay"
        />
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import ReportCard from "@/components/shared/ReportCard.vue";
import MatchedProteinList from "@/components/analysis/single/parts/MatchedProteinList.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlTableDownloadMenu from "@/components/shared/controls/ControlTableDownloadMenu.vue";
import type { TableFormat } from "@/composables/useCsvDownload";
import { proteinSummary } from "@/logic/utils/SinglePeptideReport";

/** The Matched proteins card of the single peptide report: the list of the proteins with a filter and a download. */
const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

const proteinFilter = ref("");
const proteinList = useTemplateRef<{ downloadTable(format: TableFormat): Promise<boolean> }>("proteinList");

/** Exports the matched proteins of the list in a format. */
const downloadProteins = async (format: TableFormat) => {
    if (!proteinList.value) {
        throw new Error("The list of matched proteins is not on the page.");
    }
    await proteinList.value.downloadTable(format);
};
const proteinLine = computed(() => proteinSummary(
    props.assay.proteins.length,
    props.assay.cutoffUsed
));
</script>
