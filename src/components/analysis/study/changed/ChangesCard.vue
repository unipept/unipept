<template>
    <report-card
        id="changes"
        title="Changes"
        result="The largest one first. The names for the same proteins are one change"
        aria-labelledby="changes"
    >
        <template #actions="{ compact }">
            <control-segments
                key="direction"
                v-model="direction"
                :items="DIRECTIONS"
                :collapsed="compact"
                aria-label="Direction"
            />
            <control-filter-field
                v-if="canSearch"
                key="search"
                v-model="search"
                placeholder="Find a change"
                aria-label="Find a change by a function, family or species"
            />
            <figure-download
                v-if="shown.length > 0"
                key="figure"
                :figure="() => figure"
                name="changes"
            />
            <table-download
                key="table"
                :table="table"
                name="changes"
            />
        </template>

        <div ref="figure">
            <card-legend
                groups
                changes
            />
            <study-table
                class="changes-card__table"
                :min-width="760"
            >
                <thead>
                    <tr>
                        <th scope="col">What changed</th>
                        <th scope="col">
                            Part of the family
                            <share-strip part="scale" />
                        </th>
                        <th scope="col">How large</th>
                        <th scope="col">Made by</th>
                        <td />
                    </tr>
                </thead>
                <details-row
                    v-for="change of shown"
                    :key="keyOf(change)"
                    :open="opened === keyOf(change)"
                    :name="change.name"
                    :columns="4"
                    @update:open="opened = $event ? keyOf(change) : undefined"
                >
                    <th scope="row">
                        <span class="study-table__name">{{ change.name }}</span>
                        <span class="study-table__note">
                            {{ functionCode(change.main) }}<template v-if="change.others.length > 0">,
                                {{ plural(change.others.length, "other name", "other names") }}</template>
                        </span>
                    </th>
                    <td>
                        <share-strip
                            part="samples"
                            :first="change.main.first"
                            :second="change.main.second"
                        />
                    </td>
                    <td>
                        <share-change
                            :averages="change.main.averages"
                            :change="change.main"
                        />
                    </td>
                    <td>
                        {{ change.familyName }}
                        <span class="study-table__note">
                            <template v-if="change.makers === 'unknown'">species not known</template>
                            <template v-else-if="change.makers === 'several'">several species</template>
                            <template v-else>
                                <span
                                    v-for="{ species, group } of change.makers"
                                    :key="species + group"
                                >
                                    mostly <em>{{ shortName(species) }}</em>
                                    <template v-if="group"> in {{ group }}</template>
                                </span>
                            </template>
                        </span>
                    </td>
                    <template #details>
                        <change-details
                            :change="change"
                            :tests="testsText(change)"
                            :groups="groups"
                        />
                    </template>
                </details-row>
            </study-table>
        </div>
        <p
            v-if="found.length === 0"
            class="changes-card__none"
        >
            {{ ofDirection.length > 0
                ? `No change matches “${search}”.`
                : `No function goes ${direction === "more" ? "up" : "down"} clearly.` }}
        </p>
        <list-pager
            v-model="page"
            :total="found.length"
            :size="ROWS"
            rows="changes"
        />
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import ChangeDetails from "@/components/analysis/study/changed/ChangeDetails.vue";
import type { ShownChange } from "@/components/analysis/study/changed/ShownChange";
import DetailsRow from "@/components/analysis/study/DetailsRow.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import ListPager from "@/components/analysis/study/ListPager.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import type { Table } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import useShownRows from "@/composables/useShownRows";
import { shortName } from "@/logic/processors/study/ChangeWords";
import { functionCode } from "@/logic/processors/study/FunctionNames";
import type { AnnotationKind } from "@/logic/processors/study/ProteinChanges";
import { plural } from "@/logic/utils/Formatting";

/** The clear changes, each on a row that opens for its details. */
const props = defineProps<{
    /** The largest one first. */
    changes: ShownChange[];
    /** For every kind the number of tests. */
    tests: Record<AnnotationKind, number>;
    /** The names of both groups. */
    groups: [string, string];
    /** All changes, for a file. */
    table: () => Table;
}>();

type Direction = "all" | "more" | "less";
const DIRECTIONS: { value: Direction, title: string }[] = [
    { value: "all", title: "All" }, { value: "more", title: "More" }, { value: "less", title: "Less" }
];
const direction = ref<Direction>("all");
const ofDirection = computed(() => props.changes.filter(({ isMore }) =>
    direction.value === "all" || isMore === (direction.value === "more")));

/** The number of changes on a page of the table. */
const ROWS = 8;
const { search, page, canSearch, found, shown } = useShownRows(
    () => ofDirection.value, ROWS, ({ main, name, mostOf, others, familyName, makers }) => [
        ...[main, ...others].map(functionCode),
        ...others.map(other => other.name),
        ...typeof makers === "string" ? [] : makers.flatMap(({ species }) => [species, shortName(species)]),
        name, mostOf ?? "", familyName
    ]
);
const figure = useTemplateRef("figure");

const keyOf = ({ family, main }: ShownChange) => `${family} ${main.annotation}`;
/** The change with its details open. */
const opened = ref<string>();

const TESTED: Record<AnnotationKind, [string, string]> = {
    EC: ["enzyme", "enzymes"],
    GO: ["GO term", "GO terms"],
    IPR: ["InterPro entry", "InterPro entries"],
    KEGG: ["pathway", "pathways"]
};
const testsText = ({ main: { kind } }: ShownChange) => `${plural(props.tests[kind], ...TESTED[kind])} in the families`;
</script>

<style scoped>
.changes-card__table thead .share-strip {
    margin-top: 4px;
}

.changes-card__table thead th:nth-child(1) {
    width: 35%;
}

.changes-card__table thead th:nth-child(2) {
    width: 19%;
}

.changes-card__table thead th:nth-child(3) {
    width: 20%;
}

.changes-card__table tbody .share-strip {
    margin-top: 2px;
}

.changes-card__table .study-table__note > span {
    display: block;
}

.changes-card__none {
    margin: 0 16px 16px !important;
    font-size: 15px;
}
</style>
