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
        </template>

        <matched-protein-list
            :filter="proteinFilter"
            :assay="assay"
        />
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import ReportCard from "@/components/shared/ReportCard.vue";
import MatchedProteinList from "@/components/analysis/single/parts/MatchedProteinList.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import { proteinSummary } from "@/logic/utils/SinglePeptideReport";

/** The Matched proteins card of the single peptide report: the list of the proteins with a filter. */
const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

const proteinFilter = ref("");
const proteinLine = computed(() => proteinSummary(
    props.assay.proteins.length,
    props.assay.cutoffUsed
));
</script>
