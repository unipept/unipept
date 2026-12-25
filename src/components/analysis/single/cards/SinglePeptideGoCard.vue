<template>
    <report-card
        :id="annotation.slug"
        :result="annotation.counts"
        :title="annotation.title"
        :level="3"
        :view="goNamespace"
    >
        <template
            v-if="annotation.rows.length > 0"
            #actions="{ compact }"
        >
            <control-segments
                key="segments"
                v-model="goNamespace"
                :items="goNamespaces.map(namespace => ({ value: namespace.namespace, title: namespace.title, count: namespace.rows.length }))"
                :collapsed="compact"
                aria-label="GO namespace"
            />
            <control-filter-field
                key="filter"
                v-model="goFilter"
                aria-label="Filter the GO terms"
            />
            <control-table-download-menu
                key="csv"
                :save="format => downloadTable(peptide, annotation, goRows, format)"
            />
        </template>

        <p
            v-if="annotation.rows.length === 0"
            class="spa-report__empty"
        >
            {{ annotation.empty }}
        </p>
        <p
            v-else-if="selectedGoNamespace.rows.length === 0"
            class="spa-report__empty"
        >
            No GO term for {{ selectedGoNamespace.title.toLowerCase() }} is on more than {{ DEFAULT_PERCENTAGE }}% of the proteins with a GO term.
        </p>
        <div
            v-else
            class="spa-report__split"
        >
            <p
                v-if="goRows.length === 0"
                class="spa-report__empty"
            >
                No GO term in this list matches "{{ goFilter }}"
            </p>
            <ranked-term-list
                v-else
                :terms="goRows"
            />
            <single-peptide-go-chart
                class="spa-report__thumb"
                :terms="selectedGoNamespace.rows"
                :namespace="selectedGoNamespace.title"
                :peptide="peptide"
            />
        </div>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import SinglePeptideGoChart from "@/components/analysis/single/parts/SinglePeptideGoChart.vue";
import RankedTermList from "@/components/analysis/single/parts/RankedTermList.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlTableDownloadMenu from "@/components/shared/controls/ControlTableDownloadMenu.vue";
import { type Annotation, filterRows, useTermTableDownload } from "@/composables/useReportAnnotations";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import { DEFAULT_PERCENTAGE } from "@/logic/processors/functional/FunctionalAggregation";

/**
 * The GO terms card of the single peptide report: the terms of one namespace at a time as a ranked list with a filter,
 * beside the QuickGO chart of the most frequent ones.
 */
const props = defineProps<{
    annotation: Annotation;
    peptide: string;
}>();

const GO_NAMESPACES = [
    { namespace: GoNamespace.BiologicalProcess, title: "Biological process" },
    { namespace: GoNamespace.CellularComponent, title: "Cellular component" },
    { namespace: GoNamespace.MolecularFunction, title: "Molecular function" }
];

const { downloadTable } = useTermTableDownload();

const goNamespaces = computed(() => GO_NAMESPACES.map(namespace => ({
    ...namespace,
    rows: props.annotation.rows.filter(row => row.namespace === namespace.namespace)
})));

const chosenGoNamespace = ref<GoNamespace>();
const goNamespace = computed<GoNamespace>({
    get: () => chosenGoNamespace.value
        ?? (goNamespaces.value.find(namespace => namespace.rows.length > 0) ?? goNamespaces.value[0]).namespace,
    set: namespace => chosenGoNamespace.value = namespace
});
const selectedGoNamespace = computed(() => goNamespaces.value.find(namespace => namespace.namespace === goNamespace.value)!);

const goFilter = ref("");
const goRows = computed(() => filterRows(selectedGoNamespace.value.rows, goFilter.value));
</script>

<style scoped>
/*
 * The table starts at the top. The QuickGO chart is centred on a higher table, and at the top beside a lower one,
 * because a row is as high as its highest cell.
 */
.spa-report__split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 180px;
    gap: 0 16px;
    align-items: start;
    padding-right: 16px;
}

.spa-report__thumb {
    display: flex;
    align-self: center;
    flex-direction: column;
    align-items: center;
    margin: 0;
    padding: 12px 0;
}

@media (max-width: 640px) {
    .spa-report__split {
        grid-template-columns: minmax(0, 1fr);
        padding-right: 0;
    }

    .spa-report__thumb {
        justify-self: center;
        width: 100%;
        max-width: 240px;
        padding: 12px 0 16px;
    }
}
</style>
