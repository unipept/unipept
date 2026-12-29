<template>
    <report-card
        id="microbes"
        title="Microbes"
        result="Part of all microbes, in every sample"
        :view="`${view} ${rank}`"
        aria-labelledby="microbes"
    >
        <template #actions="{ compact }">
            <control-select
                key="rank"
                v-model="rank"
                :items="RANKS"
                :width="136"
                aria-label="Rank"
            />
            <control-segments
                key="view"
                v-model="view"
                :items="VIEWS"
                :collapsed="compact"
                aria-label="Picture"
            />
            <control-segments
                v-if="canSearch && hasClear"
                key="order"
                v-model="order"
                :items="ORDERS"
                :collapsed="compact"
                aria-label="Order"
            />
            <control-filter-field
                v-if="canSearch"
                key="search"
                v-model="search"
                :placeholder="`Find a ${RANK_NAMES[rank].one}`"
                :aria-label="`Find a ${RANK_NAMES[rank].one}`"
            />
            <figure-download
                v-if="taxa.length > 0 && (view === 'bars' || found.length > 0)"
                key="download"
                :figure="() => figure"
                :name="`microbes_${rank}_${view}`"
            />
            <table-download
                v-if="taxa.length > 0"
                key="table"
                :table="() => taxaTable(taxa, 'all microbes', study)"
                :name="`microbes_${rank}`"
            />
        </template>

        <v-progress-linear
            v-if="isLoading"
            indeterminate
            color="primary"
            aria-label="Looking up the names"
        />
        <template v-else>
            <div ref="figure">
                <sample-bars
                    v-if="view === 'bars'"
                    :taxa="taxa"
                    :rank="rank"
                    :colored="COLORS"
                />
                <template v-else-if="found.length > 0">
                    <card-legend groups />
                    <sample-heatmap :rows="heatmap" />
                </template>
            </div>

            <p
                v-if="taxa.length === 0"
                class="taxa-card__none"
            >
                {{ rank === "species"
                    ? "No microbe has enough peptides of its own to tell its species. Choose a higher rank."
                    : `We do not know the ${RANK_NAMES[rank].one} of any microbe.` }}
            </p>
            <p
                v-else-if="found.length === 0"
                class="taxa-card__none"
            >
                No {{ RANK_NAMES[rank].one }} matches “{{ search }}”.
            </p>
            <study-table
                v-if="found.length > 0"
                class="taxa-card__table"
                :min-width="610"
            >
                <thead>
                    <tr>
                        <th scope="col">{{ title }}</th>
                        <th scope="col">Part of all microbes</th>
                        <th
                            v-if="hasMiddle"
                            scope="col"
                        >
                            Next to the {{ RANK_NAMES[rank].one }} in the middle
                        </th>
                        <td />
                    </tr>
                </thead>
                <details-row
                    v-for="taxon of shown"
                    :key="taxon.id"
                    :open="opened === taxon.id"
                    :name="taxon.name"
                    :columns="hasMiddle ? 3 : 2"
                    @update:open="opened = $event ? taxon.id : undefined"
                >
                    <th scope="row">
                        <span class="taxa-card__name">
                            <span
                                v-if="view === 'bars'"
                                class="taxa-card__color"
                                :style="{ background: taxon.color }"
                            />
                            <span>
                                <component
                                    :is="isSpecies(taxon) ? 'em' : 'span'"
                                    class="study-table__name"
                                >
                                    {{ taxon.name }}
                                </component>
                                <span
                                    v-if="isSpecies(taxon)"
                                    class="study-table__note"
                                >
                                    {{ taxon.familyName }}
                                </span>
                            </span>
                        </span>
                    </th>
                    <td>
                        <share-change
                            :averages="taxon.averages"
                            :change="taxon.change"
                        />
                    </td>
                    <td
                        v-if="hasMiddle"
                        class="taxa-card__middle"
                    >
                        <change-mark
                            v-if="taxon.nextToMiddle?.isClear"
                            :more="taxon.nextToMiddle.change > 0"
                        />
                        {{ taxon.nextToMiddle
                            ? sizeText(taxon.nextToMiddle.change) + (taxon.nextToMiddle.isClear ? "" : ", not clear")
                            : "too little to test" }}
                    </td>
                    <template #details>
                        <taxon-details
                            :taxon="taxon"
                            :parts="partsOf(taxon)"
                            :tests="tests"
                        />
                    </template>
                </details-row>
            </study-table>
            <list-pager
                v-model="page"
                :total="found.length"
                :size="ROWS"
                :rows="RANK_NAMES[rank].many"
            />
            <p
                v-if="pair"
                class="taxa-card__middle-text"
            >
                <strong>
                    Next to {{ pair.other.name }}, {{ pair.grown.name }} became {{ pair.times }}.
                    That is {{ verdictText(pair.grown.nextToMiddle) }}.
                </strong>
                But did it grow, or did the other one shrink? These numbers cannot tell, because parts always add up to
                100%.
            </p>
            <p
                v-else-if="hasMiddle"
                class="taxa-card__middle-text"
            >
                Parts always add up to 100%, so one can also seem to grow because another one shrinks. That is why each
                {{ RANK_NAMES[rank].one }} is also compared with the one in the middle.
            </p>
        </template>

        <template #footer>{{ note }}</template>
    </report-card>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, ref, useTemplateRef } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import DetailsRow from "@/components/analysis/study/DetailsRow.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import ListPager from "@/components/analysis/study/ListPager.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { COLORS } from "@/components/analysis/study/taxonColors";
import SampleBars from "@/components/analysis/study/who/SampleBars.vue";
import SampleHeatmap from "@/components/analysis/study/who/SampleHeatmap.vue";
import { isSpecies, RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon, TaxonRank } from "@/components/analysis/study/who/ShownTaxon";
import TaxonDetails from "@/components/analysis/study/who/TaxonDetails.vue";
import { taxaTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import useShownRows from "@/composables/useShownRows";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shortName, sizeText, verdictText } from "@/logic/processors/study/ChangeWords";
import { changeSize } from "@/logic/processors/study/StudyParts";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/**
 * The microbes of the compared samples at one rank: a picture of every sample, and a table with what changes. Every
 * share is a part of all microbes.
 */
const props = defineProps<{
    /** The microbes at the chosen rank, the largest one first. */
    taxa: ShownTaxon[];
    /** The smaller taxa that one of them is made of. */
    partsOf: (taxon: ShownTaxon) => ShownTaxon[];
    /** The names of the higher taxa that one of them is in. The user can search for them too. */
    lineageOf: (taxon: ShownTaxon) => string[];
    /** Whether the names are being looked up. */
    isLoading: boolean;
}>();

const study = useStudyStore();

const rank = defineModel<TaxonRank>("rank", { required: true });
const search = defineModel<string>("search", { required: true });

const titleOf = (name: string) => name[0].toUpperCase() + name.slice(1);
const RANKS = (Object.keys(RANK_NAMES) as TaxonRank[]).map(value => ({ value, title: titleOf(RANK_NAMES[value].one) }));
const title = computed(() => titleOf(RANK_NAMES[rank.value].one));

/** What this rank has that the one below it does not have. */
const note = computed(() => {
    if (rank.value === "species") {
        return "A peptide that many species share has no species here. Choose a higher rank to see where it belongs.";
    }
    if (rank.value === "genus") {
        return "A genus is the sum of its species.";
    }
    const taxon = rank.value === "order" ? "An order" : `A ${rank.value}`;
    const parts = rank.value === "family" ? "species" : "families";
    return `${taxon} also has the peptides that its ${parts} share. A higher rank leaves less unknown, but it also `
        + "tells less.";
});

type View = "bars" | "heatmap";
const VIEWS: { value: View, title: string }[] = [{ value: "bars", title: "Bars" }, { value: "heatmap", title: "Heatmap" }];
const view = ref<View>("bars");
const figure = useTemplateRef("figure");

/** The number of taxa on a page of the table. The first page has the same ones as the bars. */
const ROWS = COLORS;
type Order = "size" | "change";
const ORDERS: { value: Order, title: string }[] = [
    { value: "size", title: "Largest first" }, { value: "change", title: "Changes first" }
];
const order = ref<Order>("size");
const hasClear = computed(() => props.taxa.some(({ change }) => change?.isClear));
/** The clear changes with the largest gain or loss come first, and then the others, the largest one first. */
const inOrder = computed(() => order.value === "size" ? props.taxa : d3.sort(
    props.taxa,
    ({ change }) => !change?.isClear,
    taxon => taxon.change?.isClear ? -changeSize(taxon) : 0
));
const { page, canSearch, found, shown } = useShownRows(
    () => inOrder.value,
    ROWS,
    taxon => [taxon.name, ...isSpecies(taxon) ? [shortName(taxon.name)] : [], ...props.lineageOf(taxon)],
    search
);
/** The taxon with its details open. */
const opened = ref<NcbiId>();

const heatmap = computed(() => shown.value.map(taxon => ({
    id: taxon.id, name: taxon.name, isSpecies: isSpecies(taxon), shares: [...taxon.first, ...taxon.second]
})));

const tests = computed(() => {
    const { one, many } = RANK_NAMES[rank.value];
    return plural(props.taxa.filter(({ change }) => change).length, one, many);
});

const nextToMiddle = computed(() => props.taxa.filter(({ nextToMiddle }) => nextToMiddle));
/** Two have no middle: the one that grew next to the other one. */
const pair = computed(() => {
    if (nextToMiddle.value.length !== 2) {
        return undefined;
    }
    const [other, grown] = [...nextToMiddle.value].sort((a, b) => a.nextToMiddle!.change - b.nextToMiddle!.change);
    return { other, grown, times: sizeText(grown.nextToMiddle!.change).replace(/more$/, "larger") };
});
const hasMiddle = computed(() => nextToMiddle.value.length > 2);
</script>

<style scoped>
.report-card {
    container-type: inline-size;
}

.taxa-card__table thead th:nth-child(1) {
    width: 40%;
}

.taxa-card__table thead th:nth-child(2) {
    width: 26%;
}

.taxa-card__name {
    display: flex;
    align-items: center;
    gap: 10px;
}

/* The name of a taxon that is not in the bars starts at the same place. */
.taxa-card__color {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.taxa-card__middle .change-mark {
    margin-right: 4px;
}

.taxa-card__none {
    margin: 0 16px 16px !important;
    font-size: 15px;
}

.taxa-card__middle-text {
    max-width: 80ch;
    margin: 8px 16px 16px !important;
    font-size: 15px;
    line-height: 23px;
    text-wrap: pretty;
}

.taxa-card__middle-text strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}
</style>
