<template>
    <single-peptide-section
        id="interpro"
        :result="annotationCounts(annotation.annotated, annotation.rows.length, annotation.term)"
        title="InterPro"
        :level="3"
        :view="iprCategory"
    >
        <template
            v-if="annotation.rows.length > 0"
            #actions
        >
            <control-select
                key="category"
                v-model="iprCategory"
                :width="240"
                :items="iprCategories"
                aria-label="InterPro category"
            />
            <control-filter-field
                key="filter"
                v-model="iprFilter"
                aria-label="Filter the InterPro entries"
            />
            <control-table-download-menu
                key="csv"
                :save="format => downloadTable(peptide, annotation, iprRows, format)"
            />
        </template>

        <p
            v-if="annotation.rows.length === 0"
            class="spa-report__empty"
        >
            {{ annotation.line }}.
        </p>
        <p
            v-else-if="iprRows.length === 0"
            class="spa-report__empty"
        >
            No InterPro entry matches "{{ iprFilter }}"
        </p>
        <ranked-term-list
            v-else
            :terms="iprRows"
        />
    </single-peptide-section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import SinglePeptideSection from "@/components/analysis/single/SinglePeptideSection.vue";
import RankedTermList from "@/components/analysis/single/RankedTermList.vue";
import ControlSelect from "@/components/shared/ControlSelect.vue";
import ControlFilterField from "@/components/shared/ControlFilterField.vue";
import ControlTableDownloadMenu from "@/components/shared/ControlTableDownloadMenu.vue";
import { type Annotation, filterRows, useTermTableDownload } from "@/composables/useReportAnnotations";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import { formatNumber } from "@/logic/utils/Formatting";
import { annotationCounts, interproCategoryName } from "@/logic/utils/SinglePeptideReport";

/**
 * The InterPro card of the single peptide report: the entries of all or one category as a ranked list with a filter.
 */
const props = defineProps<{
    annotation: Annotation;
    peptide: string;
}>();

/** The value of the InterPro select that shows all categories. */
const ALL_IPR_CATEGORIES = "all";

const { downloadTable } = useTermTableDownload();

/**
 * The categories of the InterPro select, as on the metaproteomics pages, with the number of entries of each. A
 * category without entries cannot be selected.
 */
const iprCategory = ref<string>(ALL_IPR_CATEGORIES);
const iprCategories = computed(() => {
    const rows = props.annotation.rows;
    const count = (category: string) => rows.filter(row => row.namespace.toLowerCase() === category).length;
    return [
        { title: `All categories (${formatNumber(rows.length)})`, value: ALL_IPR_CATEGORIES },
        ...Object.values(InterproNamespace).map(category => ({
            title: `${interproCategoryName(category, true)} (${formatNumber(count(category))})`,
            value: category,
            disabled: count(category) === 0
        }))
    ];
});
const iprFilter = ref("");
const iprRows = computed(() => filterRows(
    props.annotation.rows.filter(row =>
        iprCategory.value === ALL_IPR_CATEGORIES || row.namespace.toLowerCase() === iprCategory.value),
    iprFilter.value,
    true
));
</script>
