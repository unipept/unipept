<template>
    <report-card
        id="species"
        title="Species in every sample"
        :result="species.length > 0 ? 'Choose a species to see more' : undefined"
        :view="view"
    >
        <template #actions="{ compact }">
            <control-segments
                key="view"
                v-model="view"
                :items="VIEWS"
                :collapsed="compact"
                aria-label="Picture"
            />
        </template>

        <sample-bars
            v-if="view === 'bars'"
            :species="species"
            :colored="colored"
        />
        <sample-heatmap
            v-else
            :rows="heatmap"
        />

        <p
            v-if="species.length === 0"
            class="species-card__none"
        >
            No microbe has enough peptides of its own to tell its species. Its family is below.
        </p>
        <div
            v-else
            class="species-card__table"
        >
            <table>
                <thead>
                    <tr>
                        <th scope="col">Species</th>
                        <th scope="col">Part of all microbes</th>
                        <th
                            scope="col"
                            class="species-card__number"
                        >
                            Own peptides
                        </th>
                        <th scope="col">What it can be</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="one of shown"
                        :key="one.id"
                    >
                        <th scope="row">
                            <span
                                class="species-card__color"
                                :style="{ background: one.color }"
                            />
                            <span>
                                <button
                                    type="button"
                                    class="ui-link"
                                    :aria-pressed="one.id === chosen"
                                    @click="chosen = one.id"
                                >
                                    {{ one.name }}
                                </button>
                                <span class="species-card__family">{{ one.familyName }}</span>
                            </span>
                        </th>
                        <td>
                            <share-change
                                :averages="one.averages"
                                :change="one.change"
                            />
                        </td>
                        <td class="species-card__number">{{ formatNumber(one.ownPeptides) }}</td>
                        <td>{{ identityText(one.ownPeptides) }}</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <button
            v-if="species.length > ROWS"
            type="button"
            class="ui-link species-card__all"
            @click="showsAll = !showsAll"
        >
            {{ showsAll ? `Show the ${ROWS} largest species` : `Show all ${formatNumber(species.length)} species` }}
        </button>

        <template #footer>
            Bars and table: part of all microbes. Heatmap: part of the whole sample.
            <template v-if="animalsAndPlants.length > 0">
                Animals and plants are not microbes, so they are only in the heatmap: {{ outsiders }}.
            </template>
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import SampleBars from "@/components/analysis/study/who/SampleBars.vue";
import SampleHeatmap from "@/components/analysis/study/who/SampleHeatmap.vue";
import type { ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { identityText, shareText } from "@/logic/processors/study/ChangeWords";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";
import { formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The species of the compared samples: a picture of every sample, and a table with what changes. */
const props = defineProps<{
    /** The microbes, the largest one first. */
    species: ShownSpecies[];
    /** How many of them have a colour of their own. */
    colored: number;
    /** The other species, as a share of the whole sample. */
    animalsAndPlants: (TaxonPart & { name: string })[];
}>();

/** The id of the chosen species. */
const chosen = defineModel<NcbiId>("chosen");

const study = useStudyStore();

const VIEWS: { value: "bars" | "heatmap", title: string }[] = [{ value: "bars", title: "Bars" }, { value: "heatmap", title: "Heatmap" }];
const view = ref<"bars" | "heatmap">("bars");

/** The number of species in the table, until the user asks for all of them. */
const ROWS = 10;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? props.species : props.species.slice(0, ROWS));

/** The largest animals and plants, for example "Homo sapiens (3% → 11%)". */
const outsiders = computed(() => props.animalsAndPlants
    .slice(0, 3)
    .map(({ name, averages }) => `${name} (${shareText(averages[0])} → ${shareText(averages[1])})`)
    .concat(props.animalsAndPlants.length > 3 ? [`and ${props.animalsAndPlants.length - 3} more`] : [])
    .join(", "));

const heatmap = computed(() => {
    const { first, second } = study.parts!.microbes;
    const microbes = [...first, ...second];
    return [
        ...shown.value.map(({ id, name, first, second }) =>
            ({ id, name, shares: [...first, ...second].map((share, i) => share * microbes[i]) })),
        ...props.animalsAndPlants.map(({ id, name, first, second }) => ({ id, name, shares: [...first, ...second] }))
    ];
});
</script>

<style scoped>
.report-card {
    container-type: inline-size;
}

.species-card__table {
    padding: 0 8px;
    overflow-x: auto;
}

.species-card__table table {
    width: 100%;
    min-width: 610px;
    border-collapse: collapse;
}

.species-card__table :is(th, td) {
    padding: 8px;
    font-size: 15px !important;
    font-weight: 400;
    line-height: 20px;
    text-align: left;
}

.species-card__table thead th {
    font-size: 13px !important;
    font-weight: 600;
    vertical-align: bottom;
    color: var(--ui-text-muted);
}

.species-card__table thead th:nth-child(1) {
    width: 33%;
}

.species-card__table thead th:nth-child(2) {
    width: 27%;
}

.species-card__table thead th:nth-child(3) {
    width: 12%;
}

.species-card__table tbody tr {
    border-top: 1px solid var(--ui-border);
}

.species-card__table tbody th {
    display: flex;
    align-items: center;
    gap: 10px;
}

.species-card__table tbody th button {
    font-weight: 500;
    font-style: italic;
    text-align: left;
}

.species-card__table tbody th button[aria-pressed="true"] {
    color: var(--ui-selected-text);
    text-decoration: underline solid var(--ui-selected-border) 2px;
}

.species-card__table .species-card__number {
    text-align: right;
}

.species-card__table .species-card__number + :is(th, td) {
    padding-left: 28px;
}

.species-card__table td:last-child {
    font-size: 14px !important;
}

.species-card__color {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.species-card__family {
    display: block;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.species-card__none {
    margin: 0 16px 16px !important;
    font-size: 15px;
}

.species-card__all {
    margin: 4px 16px 12px;
    font-size: 14px;
}
</style>
