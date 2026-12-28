<template>
    <report-card
        id="microbes"
        title="Microbes in every sample"
        :result="taxa.length > 0 ? 'Choose a name to see more' : undefined"
        :view="`${view} ${rank}`"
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
        </template>

        <v-progress-linear
            v-if="isLoading"
            indeterminate
            color="primary"
            aria-label="Looking up the names"
        />
        <template v-else>
            <sample-bars
                v-if="view === 'bars'"
                :taxa="taxa"
                :rank="rank"
                :colored="COLORS"
            />
            <sample-heatmap
                v-else-if="taxa.length > 0"
                :rows="heatmap"
            />

            <p
                v-if="taxa.length === 0"
                class="taxa-card__none"
            >
                {{ rank === "species"
                    ? "No microbe has enough peptides of its own to tell its species. Choose a higher rank."
                    : `We do not know the ${RANK_NAMES[rank].one} of any microbe.` }}
            </p>
            <study-table
                v-else
                class="taxa-card__table"
                :min-width="610"
            >
                <thead>
                    <tr>
                        <th scope="col">{{ title }}</th>
                        <th scope="col">Part of all microbes</th>
                        <th
                            v-if="rank === 'species'"
                            scope="col"
                        >
                            What it can be
                        </th>
                        <th
                            v-else-if="hasMiddle"
                            scope="col"
                        >
                            Next to the {{ RANK_NAMES[rank].one }} in the middle
                        </th>
                    </tr>
                </thead>
                <tbody
                    v-for="taxon of shown"
                    :key="taxon.id"
                >
                    <tr>
                        <th scope="row">
                            <span class="taxa-card__name">
                                <span
                                    class="taxa-card__color"
                                    :style="{ background: taxon.color }"
                                />
                                <span>
                                    <button
                                        type="button"
                                        :class="['ui-link', { 'taxa-card__species': isSpecies(taxon) }]"
                                        :aria-expanded="opened === taxon.id"
                                        @click="opened = opened === taxon.id ? undefined : taxon.id"
                                    >
                                        {{ taxon.name }}
                                    </button>
                                    <span
                                        v-if="isSpecies(taxon)"
                                        class="taxa-card__family"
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
                        <td v-if="isSpecies(taxon)">{{ identityText(taxon.ownPeptides) }}</td>
                        <td
                            v-else-if="hasMiddle"
                            class="taxa-card__middle"
                        >
                            <change-mark
                                v-if="taxon.nextToMiddle?.isClear"
                                :more="taxon.nextToMiddle.change > 0"
                            />
                            {{ taxon.nextToMiddle
                                ? `${sizeText(taxon.nextToMiddle.change)}, ${verdictText(taxon.nextToMiddle)}`
                                : "too little to test" }}
                        </td>
                    </tr>
                    <tr v-if="opened === taxon.id">
                        <td :colspan="rank === 'species' || hasMiddle ? 3 : 2">
                            <taxon-details
                                :taxon="taxon"
                                :parts="partsOf(taxon)"
                                :tests="tests"
                            />
                        </td>
                    </tr>
                </tbody>
            </study-table>
            <button
                v-if="taxa.length > ROWS"
                type="button"
                class="ui-link taxa-card__all"
                @click="showsAll = !showsAll"
            >
                {{ showsAll
                    ? `Show the ${ROWS} largest ${RANK_NAMES[rank].many}`
                    : `Show all ${formatNumber(taxa.length)} ${RANK_NAMES[rank].many}` }}
            </button>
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
import { computed, ref } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import { COLORS } from "@/components/analysis/study/taxonColors";
import SampleBars from "@/components/analysis/study/who/SampleBars.vue";
import SampleHeatmap from "@/components/analysis/study/who/SampleHeatmap.vue";
import { isSpecies, RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon, TaxonRank } from "@/components/analysis/study/who/ShownTaxon";
import TaxonDetails from "@/components/analysis/study/who/TaxonDetails.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { identityText, sizeText, verdictText } from "@/logic/processors/study/ChangeWords";
import { formatNumber, plural } from "@/logic/utils/Formatting";

/**
 * The microbes of the compared samples at one rank: a picture of every sample, and a table with what changes. Every
 * share is a part of all microbes.
 */
const props = defineProps<{
    /** The microbes at the chosen rank, the largest one first. */
    taxa: ShownTaxon[];
    /** The smaller taxa that one of them is made of. */
    partsOf: (taxon: ShownTaxon) => ShownTaxon[];
    /** Whether the names are being looked up. */
    isLoading: boolean;
}>();

const rank = defineModel<TaxonRank>("rank", { required: true });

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

/** The number of taxa in the table, until the user asks for all of them. */
const ROWS = 10;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? props.taxa : props.taxa.slice(0, ROWS));
/** The taxon with its details open. */
const opened = ref<NcbiId | undefined>(props.taxa[0]?.id);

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
    width: 36%;
}

.taxa-card__table thead th:nth-child(2) {
    width: 30%;
}

.taxa-card__name {
    display: flex;
    align-items: center;
    gap: 10px;
}

.taxa-card__name button {
    font-size: 15px;
    font-weight: 500;
    text-align: left;
    overflow-wrap: anywhere;
}

.taxa-card__name .taxa-card__species {
    font-style: italic;
}

.taxa-card__color {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.taxa-card__family {
    display: block;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.taxa-card__middle .change-mark {
    margin-right: 4px;
}

.taxa-card__none {
    margin: 0 16px 16px !important;
    font-size: 15px;
}

.taxa-card__all {
    margin: 4px 16px 12px;
    font-size: 14px;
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
