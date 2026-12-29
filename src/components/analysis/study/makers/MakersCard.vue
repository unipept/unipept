<template>
    <report-card
        id="makers"
        title="Pathways"
        :result="`${clear.length > 0 ? 'The largest change first. ' : ''}The larger the disc, the more protein in that row`"
        :view="view"
    >
        <template #actions="{ compact }">
            <control-select
                key="rank"
                v-model="rank"
                :items="RANK_ITEMS"
                :width="136"
                aria-label="Rank"
            />
            <control-segments
                v-if="clear.length > 0"
                key="rows"
                v-model="rows"
                :items="ROWS"
                :collapsed="compact"
                aria-label="Pathways in the table"
            />
            <control-filter-field
                v-if="canSearch"
                key="search"
                v-model="search"
                :placeholder="searchTitle"
                :aria-label="searchTitle"
            />
            <figure-download
                v-if="hasTable"
                key="download"
                :figure="() => figure"
                :name="`pathways_${rank}`"
            />
            <table-download
                v-if="hasTable"
                key="table"
                :table="() => makersTable(all, taxa, study)"
                :name="`pathways_${rank}`"
            />
        </template>

        <v-progress-linear
            v-if="isLoading"
            indeterminate
            color="primary"
            aria-label="Looking up the names"
        />
        <p
            v-else-if="taxa.length === 0"
            class="makers-card__none"
        >
            {{ noTaxaText(rank) }}
        </p>
        <div
            v-else
            ref="figure"
        >
            <card-legend>
                <legend-group
                    v-for="{ title, items } of legend"
                    :key="title"
                    :title="title"
                >
                    <li
                        v-for="{ text, averages, change } of items"
                        :key="text"
                        class="makers-card__legend"
                    >
                        <maker-discs
                            :averages="averages"
                            :change="change"
                            :largest="1"
                            aria-hidden="true"
                        />
                        {{ text }}
                    </li>
                </legend-group>
            </card-legend>
            <p
                v-if="isEmpty"
                class="makers-card__none"
            >
                No pathway or {{ RANK_NAMES[rank].one }} matches “{{ search }}”.
            </p>
            <study-table
                v-if="!isEmpty"
                :class="{ 'makers-card__table--narrow': isPage }"
                :min-width="FIXED_WIDTH + (isPage ? NARROW_WIDTH : MICROBE_WIDTH) * columns.length
                    + (table.hasRest ? MICROBE_WIDTH : 0)"
            >
                <thead>
                    <tr>
                        <th
                            scope="col"
                            class="makers-card__pathway"
                        >
                            Pathway
                        </th>
                        <th
                            v-for="{ id, name, averages } of columns"
                            :key="id"
                            scope="col"
                            class="makers-card__microbe"
                        >
                            <component
                                :is="rank === 'species' ? 'em' : 'span'"
                                class="makers-card__name"
                                :title="isPage ? `${name}: ${averages.map(shareText).join(' → ')} of all microbes` : undefined"
                            >
                                {{ shortName(name) }}
                            </component>
                            <span
                                v-if="!isPage"
                                class="makers-card__shares"
                            >
                                {{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}
                            </span>
                            <details-toggle
                                :open="opened === id"
                                :label="`Details of ${name}`"
                                @click="opened = opened === id ? undefined : id"
                            />
                        </th>
                        <th
                            v-if="table.hasRest"
                            scope="col"
                            class="makers-card__microbe makers-card__rest"
                        >
                            {{ REST }}
                        </th>
                        <th
                            scope="col"
                            class="makers-card__all"
                        >
                            All microbes together
                        </th>
                        <td />
                    </tr>
                </thead>
                <tbody
                    v-if="openedMicrobe"
                    class="study-table__open"
                >
                    <tr>
                        <td :colspan="width + 1">
                            <slot
                                name="microbe"
                                :microbe="openedMicrobe"
                            />
                        </td>
                    </tr>
                </tbody>
                <details-row
                    v-for="{ pathway, parts } of table.rows"
                    :key="pathway.key"
                    :open="opened === pathway.key"
                    :name="pathway.name"
                    :columns="width"
                    @update:open="opened = $event ? pathway.key : undefined"
                >
                    <th scope="row">
                        <span class="study-table__name">{{ pathway.name }}</span>
                        <span
                            v-if="pathway.otherNames.length > 0"
                            class="study-table__note"
                        >
                            {{ otherPathwaysText(pathway.otherNames.length) }}
                        </span>
                    </th>
                    <td
                        v-for="(part, i) of parts"
                        :key="i"
                        class="makers-card__microbe"
                        @mouseenter="pointed = {
                            cell: $event.currentTarget as HTMLElement, part, pathway: pathway.name, microbe: columns[i]?.name ?? REST
                        }"
                        @mouseleave="pointed = undefined"
                    >
                        <template v-if="isPage && part.isRest">{{ part.averages.map(shareText).join(" → ") }}</template>
                        <maker-discs
                            v-else
                            v-bind="part"
                        />
                    </td>
                    <td>
                        <share-change
                            :averages="pathway.averages"
                            :change="pathway.change"
                        />
                    </td>
                    <template #details>
                        <slot
                            name="pathway"
                            :pathway="pathway"
                        />
                    </template>
                </details-row>
            </study-table>
        </div>
        <v-tooltip
            v-if="pointed"
            :key="`${pointed.pathway} ${pointed.microbe}`"
            :model-value="true"
            :target="pointed.cell"
            :open-on-hover="false"
            location="top"
        >
            <div class="makers-card__tooltip">
                <b>{{ pointed.microbe }}</b>
                <span>{{ pointed.pathway }}</span>
                <span>{{ partText(pointed.part, study.canTest) }}</span>
            </div>
        </v-tooltip>

        <div
            v-if="!isLoading && hasTable && (foundMicrobes.length > size || foundPathways.length > ROWS_ON_PAGE)"
            class="makers-card__pagers"
        >
            <control-pager
                v-if="foundPathways.length > ROWS_ON_PAGE"
                v-model="pathwayPage"
                :total="foundPathways.length"
                :size="ROWS_ON_PAGE"
                rows="pathways"
            />
            <control-pager
                v-if="foundMicrobes.length > size"
                v-model="page"
                class="makers-card__microbe-pager"
                :total="foundMicrobes.length"
                :size="size"
                :rows="RANK_NAMES[rank].many"
            />
        </div>

        <template
            v-if="!isLoading && hasTable && isPage"
            #footer
        >
            The {{ RANK_NAMES[rank].many }} that make most of these pathways come first. The discs have the same scale on
            every page.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import { computed, ref, useTemplateRef, watch } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import DetailsRow from "@/components/analysis/study/DetailsRow.vue";
import DetailsToggle from "@/components/analysis/study/DetailsToggle.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import LegendGroup from "@/components/analysis/study/LegendGroup.vue";
import MakerDiscs from "@/components/analysis/study/makers/MakerDiscs.vue";
import { mainMakers, makerRows, partText, REST } from "@/components/analysis/study/makers/ShownPathway";
import type { RowPart, ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { noTaxaText, RANK_ITEMS, RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import { makersTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlPager from "@/components/shared/controls/ControlPager.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import { usePage } from "@/composables/useShownRows";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { otherPathwaysText, shareText, shortName } from "@/logic/processors/study/ChangeWords";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";
import { matchesFilter } from "@/logic/utils/SinglePeptideReport";
import useStudyStore from "@/store/StudyStore";

/** For every pathway how much of it each microbe makes, in both groups. The user chooses the rank of the microbes. */
const props = defineProps<{
    /** All pathways, those that change clearly first. */
    pathways: ShownPathway[];
    /** The pathways that change clearly. */
    clear: ShownPathway[];
    /** The microbes at the chosen rank, the largest one first. */
    taxa: ShownTaxon[];
    /** The number of microbes at the rank with the most of them. */
    mostTaxa: number;
    /** Whether their names are being looked up. */
    isLoading: boolean;
}>();

defineSlots<{
    /** The details of a pathway, below its row. */
    pathway: (props: { pathway: ShownPathway }) => unknown;
    /** The details of a microbe, below its name. */
    microbe: (props: { microbe: ShownTaxon }) => unknown;
}>();

const study = useStudyStore();

type Rows = "clear" | "all";
const ROWS: { value: Rows, title: string }[] = [
    { value: "clear", title: "Clear changes" }, { value: "all", title: "All pathways" }
];
const rows = ref<Rows>(props.clear.length > 0 ? "clear" : "all");
const all = computed(() => rows.value === "clear" ? props.clear : props.pathways);

const rank = defineModel<TaxonRank>("rank", { required: true });

/** The width of the other columns together, and of the column of a microbe, with its name level or upright. */
const FIXED_WIDTH = 374, MICROBE_WIDTH = 92, NARROW_WIDTH = 38;
/** The number of microbes in the table. The user can scroll to the last ones on a small screen. */
const MIN_COLUMNS = 3, MAX_COLUMNS = 6, MIN_NARROW = 6, MAX_NARROW = 12;
const figure = useTemplateRef("figure");
const { width: room } = useElementSize(figure);
/** As many as fit, with room for the rest. */
const fitting = (columnWidth: number, min: number, max: number) => room.value === 0
    ? max
    : Math.min(max, Math.max(min, Math.floor((room.value - 16 - FIXED_WIDTH - MICROBE_WIDTH) / columnWidth)));

/** The number of pathways on a page of the table. */
const ROWS_ON_PAGE = 8;

/** One search for both sides of the table: it leaves out the pathways or the microbes, when some of them match. */
const search = ref("");
/** Also when the chosen rows or the microbes of the chosen rank are few: it does not come and go. */
const canSearch = computed(() =>
    props.mostTaxa > MAX_COLUMNS || props.pathways.length > ROWS_ON_PAGE);
const searchTitle = computed(() => `Find a pathway or ${RANK_NAMES[rank.value].one}`);
const query = computed(() => canSearch.value ? search.value : "");
/** Apart from the microbes, so that the table stays at the same pathways when the rank changes. */
const matchingPathways = computed(() =>
    all.value.filter(({ name, otherNames }) => matchesFilter([name, ...otherNames], query.value)));
const matchingMicrobes = computed(() =>
    props.taxa.filter(({ name }) => matchesFilter([name, shortName(name)], query.value)));
const isEmpty = computed(() => matchingPathways.value.length === 0 && matchingMicrobes.value.length === 0);
const hasTable = computed(() => props.taxa.length > 0 && !isEmpty.value);
const foundPathways = computed(() => matchingPathways.value.length > 0 ? matchingPathways.value : all.value);
const isMicrobeSearch = computed(() => query.value !== "" && matchingMicrobes.value.length > 0);
const candidates = computed(() => isMicrobeSearch.value ? matchingMicrobes.value : props.taxa);
/** With too many for one table, they have narrow columns and pages. */
const isPage = computed(() => candidates.value.length > fitting(MICROBE_WIDTH, MIN_COLUMNS, MAX_COLUMNS));
const foundMicrobes = computed(() => isPage.value && !isMicrobeSearch.value
    ? mainMakers(foundPathways.value, rank.value, candidates.value)
    : candidates.value);
const size = computed(() => isPage.value ? fitting(NARROW_WIDTH, MIN_NARROW, MAX_NARROW) : MAX_COLUMNS);
const { page: pathwayPage, shown } = usePage(foundPathways, () => ROWS_ON_PAGE);
const { page, shown: columns } = usePage(foundMicrobes, () => size.value);

const view = computed(() => `${rows.value} ${rank.value}`);

const table = computed(() => makerRows(shown.value, rank.value, columns.value, isPage.value));
/** The number of columns: the name, the microbes, the rest and the sum. */
const width = computed(() => columns.value.length + (table.value.hasRest ? 3 : 2));

/** The pathway or the microbe with its details open. */
const opened = ref<string | NcbiId>();
const openedMicrobe = computed(() => columns.value.find(({ id }) => id === opened.value));

/** The cell that the mouse is on. Its disc has no numbers of its own. */
const pointed = ref<{ cell: HTMLElement, part: RowPart, pathway: string, microbe: string }>();
// Without its cell, the mouse never leaves it
watch(table, () => pointed.value = undefined);

interface LegendItem {
    text: string;
    averages: [number, number];
    change?: { change: number, isClear: boolean };
}
const CHANGES: LegendItem[] = [
    { text: "clearly more", averages: [0.2, 1], change: { change: 1, isClear: true } },
    { text: "clearly less", averages: [1, 0.15], change: { change: -1, isClear: true } },
    { text: "not clear", averages: [0.8, 0.7] }
];
const legend = computed((): { title: string, items: LegendItem[] }[] => [
    { title: "Groups", items: [
        { text: study.firstGroup!.name, averages: [0.45, 0] },
        { text: study.secondGroup!.name, averages: [0, 0.55] }
    ] },
    ...study.canTest ? [{ title: "Change", items: CHANGES }] : []
]);
</script>

<style scoped>
.makers-card__pathway {
    width: 180px;
    overflow-wrap: anywhere;
}

.makers-card__microbe {
    padding-right: 4px;
    padding-left: 4px;
    text-align: center;
    vertical-align: middle;
}

thead .makers-card__microbe {
    vertical-align: bottom;
}

.makers-card__pagers {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 24px;
    padding: 6px 16px;
    border-top: 1px solid var(--ui-border);
}

.makers-card__microbe-pager {
    margin-left: auto;
}

/* The name is upright, and is read from the bottom to the top. */
.makers-card__table--narrow .makers-card__name {
    display: inline-block;
    max-height: 170px;
    overflow: hidden;
    line-height: 20px;
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    white-space: nowrap;
    text-overflow: ellipsis;
}

.makers-card__table--narrow .details-toggle {
    display: flex;
    margin: 0 auto;
}

.makers-card__table--narrow .makers-card__microbe {
    padding-right: 1px;
    padding-left: 1px;
}

.makers-card__table--narrow .makers-card__rest {
    width: 92px;
}

.makers-card__table--narrow .maker-discs {
    width: 36px;
    height: 36px;
}

.makers-card__shares {
    display: block;
    font-weight: 400;
    white-space: nowrap;
}

.makers-card__tooltip {
    display: flex;
    flex-direction: column;
}

.makers-card__all {
    width: 150px;
}

tbody :is(th, td) {
    vertical-align: middle;
}

.makers-card__legend > .maker-discs {
    width: 18px;
    height: 18px;
}

.makers-card__none {
    margin: 8px 16px 16px !important;
    font-size: 15px;
}

@container (max-width: 480px) {
    .makers-card__pathway {
        width: 130px;
    }
}
</style>
