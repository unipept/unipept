<template>
    <report-card
        id="changes"
        title="The changes, largest first"
        result="Every change is one line"
    >
        <template #actions="{ compact }">
            <control-segments
                key="direction"
                v-model="direction"
                :items="DIRECTIONS"
                :collapsed="compact"
                aria-label="Direction"
            />
            <control-table-download-menu
                key="download"
                :save="save"
                label="Download the changes"
            />
        </template>

        <div class="changes-card__table">
            <table>
                <thead>
                    <tr>
                        <th scope="col">What changed</th>
                        <th scope="col">
                            Part of the family, per sample
                            <share-strip part="scale" />
                        </th>
                        <th scope="col">How large</th>
                        <th scope="col">Made by</th>
                    </tr>
                </thead>
                <tbody
                    v-for="change of shown"
                    :key="keyOf(change)"
                >
                    <tr>
                        <th scope="row">
                            <span class="changes-card__name">{{ change.name }}</span>
                            <span class="changes-card__about">
                                {{ functionCode(change.main) }}, {{ plural(change.peptides, "peptide", "peptides") }}
                            </span>
                            <button
                                type="button"
                                class="ui-link changes-card__more"
                                :aria-expanded="opened === keyOf(change)"
                                @click="opened = opened === keyOf(change) ? undefined : keyOf(change)"
                            >
                                {{ opened === keyOf(change) ? "Hide the details" : detailsText(change) }}
                            </button>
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
                            >
                                <template
                                    v-if="!isLargeChange(changeOf(change.main.averages))"
                                    #after
                                >
                                    (typical peptide: {{ sizeText(change.main.change) }})
                                </template>
                            </share-change>
                        </td>
                        <td>
                            {{ change.familyName }}
                            <span class="changes-card__makers">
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
                    </tr>
                    <tr
                        v-if="opened === keyOf(change)"
                        class="changes-card__details"
                    >
                        <td colspan="4">
                            <change-details
                                :change="change"
                                :tests="testsText(change)"
                                :groups="groups"
                            />
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p
            v-if="ofDirection.length === 0"
            class="changes-card__none"
        >
            No function goes {{ direction === "more" ? "up" : "down" }} clearly.
        </p>

        <template #footer>
            <div class="changes-card__footer">
                <span
                    v-for="(group, i) of groups"
                    :key="i"
                >
                    <group-mark :second="i === 1" /> one sample of {{ group }}
                </span>
                <button
                    v-if="ofDirection.length > ROWS"
                    type="button"
                    class="ui-link"
                    @click="showsAll = !showsAll"
                >
                    {{ showsAll
                        ? `Show the ${ROWS} largest changes`
                        : `Show all ${formatNumber(ofDirection.length)} changes` }}
                </button>
            </div>
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ChangeDetails from "@/components/analysis/study/changed/ChangeDetails.vue";
import type { ShownChange } from "@/components/analysis/study/changed/ShownChange";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ControlTableDownloadMenu from "@/components/shared/controls/ControlTableDownloadMenu.vue";
import type { TableFormat } from "@/composables/useCsvDownload";
import { isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import { shortName, sizeText } from "@/logic/processors/study/ChangeWords";
import { functionCode } from "@/logic/processors/study/FunctionNames";
import type { AnnotationKind } from "@/logic/processors/study/ProteinChanges";
import { formatNumber, plural } from "@/logic/utils/Formatting";

/** The clear changes, each on one line that opens for its details. */
const props = defineProps<{
    /** The largest one first. */
    changes: ShownChange[];
    /** For every kind the number of tests. */
    tests: Record<AnnotationKind, number>;
    /** The names of both groups. */
    groups: [string, string];
    /** Saves all changes in a format. */
    save: (format: TableFormat) => Promise<unknown>;
}>();

type Direction = "all" | "more" | "less";
const DIRECTIONS: { value: Direction, title: string }[] = [
    { value: "all", title: "All" }, { value: "more", title: "More" }, { value: "less", title: "Less" }
];
const direction = ref<Direction>("all");
const ofDirection = computed(() => props.changes.filter(({ isMore }) =>
    direction.value === "all" || isMore === (direction.value === "more")));

/** The number of changes in the table, until the user asks for all of them. */
const ROWS = 8;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? ofDirection.value : ofDirection.value.slice(0, ROWS));

const keyOf = ({ family, main }: ShownChange) => `${family} ${main.annotation}`;
/** The change with its details open. At first, that is the largest one. */
const opened = ref(props.changes.length > 0 ? keyOf(props.changes[0]) : undefined);

const detailsText = ({ others }: ShownChange) =>
    others.length > 0 ? `Details, and ${plural(others.length, "other name", "other names")}` : "Details";

const changeOf = ([first, second]: [number, number]) => Math.log2(second / first);

const TESTED: Record<AnnotationKind, [string, string]> = {
    EC: ["enzyme", "enzymes"],
    GO: ["GO term", "GO terms"],
    IPR: ["InterPro entry", "InterPro entries"],
    KEGG: ["pathway", "pathways"]
};
const testsText = ({ main: { kind } }: ShownChange) => `${plural(props.tests[kind], ...TESTED[kind])} in the families`;
</script>

<style scoped>
.report-card {
    container-type: inline-size;
}

.changes-card__table {
    padding: 0 8px;
    overflow-x: auto;
}

.changes-card__table table {
    width: 100%;
    min-width: 760px;
    table-layout: fixed;
    border-collapse: collapse;
}

.changes-card__table :is(th, td) {
    padding: 9px 8px;
    font-size: 14px !important;
    font-weight: 400;
    line-height: 19px;
    vertical-align: top;
    text-align: left;
}

.changes-card__table thead th {
    font-size: 13px !important;
    font-weight: 600;
    vertical-align: bottom;
    color: var(--ui-text-muted);
}

.changes-card__table thead .share-strip {
    margin-top: 4px;
}

.changes-card__table thead th:nth-child(1) {
    width: 38%;
}

.changes-card__table thead th:nth-child(2) {
    width: 22%;
}

.changes-card__table thead th:nth-child(3) {
    width: 21%;
}

.changes-card__table tbody {
    border-top: 1px solid var(--ui-border);
}

.changes-card__table tbody .share-strip {
    margin-top: 2px;
}

.changes-card__name {
    display: block;
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.changes-card__about,
.changes-card__more,
.changes-card__makers {
    font-size: 13px;
    color: var(--ui-text-muted);
}

.changes-card__about {
    margin-right: 14px;
}

.changes-card__more {
    color: var(--ui-link);
}

.changes-card__makers,
.changes-card__makers > span {
    display: block;
}

.changes-card__table .changes-card__details td {
    padding: 0 8px 12px;
}

/* The table can be wider than the card, but the details stay in view. */
.changes-card__details .change-details {
    position: sticky;
    left: 8px;
    max-width: calc(100cqi - 32px);
}

.changes-card__none {
    margin: 0 16px 16px !important;
    font-size: 15px;
}

.changes-card__footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 20px;
}

.changes-card__footer > span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
}

.changes-card__footer button {
    margin-left: auto;
    font-size: 14px;
}
</style>
