<template>
    <single-peptide-section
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
            v-model:filter="proteinFilter"
            :assay="assay"
        />
    </single-peptide-section>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import SinglePeptideSection from "@/components/analysis/single/SinglePeptideSection.vue";
import MatchedProteinList from "@/components/analysis/single/MatchedProteinList.vue";
import ControlFilterField from "@/components/shared/ControlFilterField.vue";
import ControlTableDownloadMenu from "@/components/shared/ControlTableDownloadMenu.vue";
import type { TableFormat } from "@/composables/useCsvDownload";
import { proteinSummary } from "@/logic/utils/SinglePeptideReport";

/** The Matched proteins card of the single peptide report: the list of the proteins with a filter and a download. */
const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

const proteinFilter = ref("");
const proteinList = useTemplateRef<{ downloadTable(format: TableFormat): Promise<void> }>("proteinList");

/** Exports the matched proteins of the list in a format. */
const downloadProteins = async (format: TableFormat) => {
    if (!proteinList.value) {
        throw new Error("The list of matched proteins is not on the page.");
    }
    await proteinList.value.downloadTable(format);
};
const proteinLine = computed(() => proteinSummary(
    props.assay.proteins.length,
    props.assay.peptideToData?.get(props.assay.peptide)?.cutoffUsed ?? false
));
</script>
