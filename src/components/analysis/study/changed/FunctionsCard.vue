<template>
    <report-card
        id="functions"
        title="All functions"
        result="Everything that we found in the microbes, also what does not change. The largest one first"
        :view="kind"
        aria-labelledby="functions"
    >
        <template #actions="{ compact }">
            <control-segments
                key="kind"
                v-model="kind"
                :items="kinds"
                :collapsed="compact"
                aria-label="Kind of function"
            />
            <control-filter-field
                v-if="canSearch"
                key="search"
                v-model="search"
                placeholder="Name or number"
                :aria-label="`Find ${KINDS[kind].find} by its name or number`"
            />
            <table-download
                v-if="!names.isLoading.value"
                key="table"
                :table="() => functionsTable(found, study)"
                :name="`functions_${kind}`"
            />
        </template>

        <p
            v-if="names.isLoading.value"
            class="functions-card__message"
            role="status"
        >
            Looking up the names…
        </p>
        <template v-else>
            <card-legend
                v-if="shown.length > 0"
                groups
            />
            <study-table
                v-if="shown.length > 0"
                class="functions-card__table"
                :min-width="700"
            >
                <thead>
                    <tr>
                        <th scope="col">{{ KINDS[kind].title }}</th>
                        <th scope="col">
                            Part of all microbes
                            <share-strip part="scale" />
                        </th>
                        <th scope="col">How much</th>
                        <th
                            v-if="study.canTest"
                            scope="col"
                        >
                            Inside the families
                        </th>
                        <td />
                    </tr>
                </thead>
                <details-row
                    v-for="row of shown"
                    :key="row.annotation"
                    :open="opened === row.annotation"
                    :name="row.name"
                    :columns="study.canTest ? 4 : 3"
                    @update:open="opened = $event ? row.annotation : undefined"
                >
                    <th scope="row">
                        <span class="study-table__name">{{ row.name }}</span>
                        <span class="study-table__note">{{ row.code }}</span>
                    </th>
                    <td>
                        <share-strip
                            part="samples"
                            :first="row.first"
                            :second="row.second"
                        />
                    </td>
                    <td>
                        <span class="functions-card__shares">{{ row.averages.map(shareText).join(" → ") }}</span>
                        <span class="study-table__note">{{ timesText(...row.averages, groups) }}</span>
                    </td>
                    <td v-if="study.canTest">{{ row.verdict }}</td>
                    <template #details>
                        <detail-columns>
                            <sample-details :shares="row">
                                Part of all microbes, with {{ plural(row.peptides.length, "peptide", "peptides") }}.
                            </sample-details>
                            <detail-block title="How much of its protein does a family use for it?">
                                <share-list
                                    v-if="openedFamilies.length > 0"
                                    :items="openedFamilies"
                                />
                                <p v-else>We do not know the family of these peptides.</p>
                                <template
                                    v-if="study.canTest"
                                    #note
                                >
                                    We test inside a family, because more of a family is more of all its functions.
                                </template>
                            </detail-block>
                        </detail-columns>
                    </template>
                </details-row>
            </study-table>
            <p
                v-else
                class="functions-card__message"
            >
                No {{ KINDS[kind].one }} in the microbes of these samples matches “{{ search }}”.
            </p>
            <list-pager
                v-model="page"
                :total="found.length"
                :size="ROWS"
                :rows="KINDS[kind].many"
            />
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import type { ShownFunction } from "@/components/analysis/study/changed/ShownFunction";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import DetailsRow from "@/components/analysis/study/DetailsRow.vue";
import ListPager from "@/components/analysis/study/ListPager.vue";
import SampleDetails from "@/components/analysis/study/SampleDetails.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { functionsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useShownRows from "@/composables/useShownRows";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { insideFamiliesText, shareText, timesText, verdictText } from "@/logic/processors/study/ChangeWords";
import { functionCode, functionName } from "@/logic/processors/study/FunctionNames";
import type { FunctionShare, StudyFunctions } from "@/logic/processors/study/FunctionShares";
import { ANNOTATION_KINDS } from "@/logic/processors/study/ProteinChanges";
import type { AnnotationKind } from "@/logic/processors/study/ProteinChanges";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Every function of the microbes, to look one up, whether it changes or not. */
const props = defineProps<{
    functions: StudyFunctions;
    /** The name of a family. */
    nameOf: (family: NcbiId) => string;
}>();

const study = useStudyStore();
const groups = computed((): [string, string] => [study.firstGroup!.name, study.secondGroup!.name]);

const KINDS: Record<AnnotationKind, { title: string, one: string, many: string, find: string }> = {
    EC: { title: "Enzymes", one: "enzyme", many: "enzymes", find: "an enzyme" },
    GO: { title: "GO terms", one: "GO term", many: "GO terms", find: "a GO term" },
    IPR: { title: "InterPro", one: "InterPro entry", many: "InterPro entries", find: "an InterPro entry" },
    KEGG: { title: "Pathways", one: "pathway", many: "pathways", find: "a pathway" }
};
const kinds = computed(() => ANNOTATION_KINDS
    .filter(kind => props.functions.perKind[kind].length > 0)
    .map(kind => ({ value: kind, title: KINDS[kind].title })));
const kind = ref<AnnotationKind>(kinds.value[0].value);

const leftOut = computed(() => new Set(study.comparison?.familiesLeftOut.map(({ family }) => family)));
const insideText = ({ changes, peptides }: FunctionShare) => {
    const families = new Set(peptides.map(({ family }) => family).filter(family => family !== 0));
    return families.size > 0 && [...families].every(family => leftOut.value.has(family))
        ? "Not compared"
        : insideFamiliesText(changes, props.nameOf);
};

const names = useFunctionNames(() => props.functions.perKind[kind.value].map(({ annotation }) => annotation));
const rows = computed(() => props.functions.perKind[kind.value].map((share): ShownFunction => ({
    ...share,
    name: functionName(share.annotation, names.definitionOf(share.annotation)?.name),
    code: functionCode({ kind: kind.value, annotation: share.annotation }),
    verdict: study.canTest ? insideText(share) : undefined
})));

/** The number of functions on a page of the table. */
const ROWS = 10;
const { search, page, canSearch, found, shown } = useShownRows(
    () => rows.value, ROWS, ({ name, code, annotation }) => [name, code, annotation, annotation.replace(":", " ")]
);

/** The function with its details open. */
const opened = ref<string>();
const openedFamilies = computed(() => {
    const share = rows.value.find(({ annotation }) => annotation === opened.value);
    return share ? props.functions.familiesOf(share).map(({ family, averages, change }) => ({
        id: family,
        name: props.nameOf(family),
        averages,
        change,
        note: !study.canTest ? undefined
            : leftOut.value.has(family) ? "not compared: the family itself changes too much"
                : verdictText(change, averages, "peptides")
    })) : [];
});
</script>

<style scoped>
.functions-card__table thead .share-strip {
    margin-top: 4px;
}

.functions-card__table thead th:first-child {
    width: 38%;
}

.functions-card__table tbody .share-strip {
    margin-top: 2px;
}

.functions-card__shares {
    font-weight: 500;
    white-space: nowrap;
    color: var(--ui-text-strong);
}

.functions-card__message {
    margin: 0 16px 16px !important;
    font-size: 15px;
}
</style>
