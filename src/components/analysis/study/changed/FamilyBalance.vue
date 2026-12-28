<template>
    <report-card
        id="per-family"
        class="family-balance"
        title="Per family"
        result="The number of functions that change, next to all the protein of the family"
    >
        <template #actions>
            <control-filter-field
                v-if="canSearch"
                key="search"
                v-model="search"
                placeholder="Find a family"
                aria-label="Find a family"
            />
            <figure-download
                v-if="shown.length > 0"
                key="download"
                :figure="() => figure"
                name="changes_per_family"
            />
            <table-download
                v-if="shown.length > 0"
                key="table"
                :table="() => familyChangesTable(families)"
                name="changes_per_family"
            />
        </template>

        <div
            v-if="shown.length > 0"
            ref="figure"
            class="family-balance__bars"
        >
            <family-bars :families="shown" />
        </div>
        <p
            v-else
            class="family-balance__none"
        >
            No family matches “{{ search }}”.
        </p>
        <list-pager
            v-model="page"
            :total="found.length"
            :size="ROWS"
            rows="families"
        />

        <template #footer>A family that only becomes more common does not count as a change here.</template>
    </report-card>
</template>

<script setup lang="ts">
import { useTemplateRef } from "vue";
import FamilyBars from "@/components/analysis/study/changed/FamilyBars.vue";
import type { ShownFamilyChanges } from "@/components/analysis/study/changed/ShownChange";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import ListPager from "@/components/analysis/study/ListPager.vue";
import { familyChangesTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import useShownRows from "@/composables/useShownRows";

/** For every family how many of its functions go down, and how many go up. */
const props = defineProps<{
    /** The one with the most changes first. */
    families: ShownFamilyChanges[];
}>();

/** The number of families on a page. */
const ROWS = 6;
const { search, page, canSearch, found, shown } = useShownRows(() => props.families, ROWS, ({ name }) => [name]);

const figure = useTemplateRef("figure");
</script>

<style scoped>
.family-balance__bars {
    padding: 12px 16px;
}

.family-balance__none {
    margin: 16px !important;
    font-size: 15px;
}
</style>
