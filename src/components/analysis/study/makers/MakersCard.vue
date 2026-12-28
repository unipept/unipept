<template>
    <report-card
        id="makers"
        title="Pathways and microbes"
        result="Choose a name to see more"
        :view="view"
    >
        <template #actions="{ compact }">
            <control-segments
                v-if="clear.length > 0"
                key="rows"
                v-model="rows"
                :items="ROWS"
                :collapsed="compact"
                aria-label="Pathways in the table"
            />
            <control-segments
                v-if="species.length > 0"
                key="kind"
                v-model="kind"
                :items="KINDS"
                :collapsed="compact"
                aria-label="Microbes in the table"
            />
        </template>

        <study-table :min-width="400 + 92 * (columns.length + (table.hasRest ? 1 : 0))">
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
                        <button
                            type="button"
                            :class="['ui-link', { 'makers-card__species': kind === 'species' }]"
                            :aria-expanded="opened === id"
                            @click="toggle(id)"
                        >
                            {{ shortName(name) }}
                        </button>
                        <span>{{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}</span>
                    </th>
                    <th
                        v-if="table.hasRest"
                        scope="col"
                        class="makers-card__microbe"
                    >
                        {{ REST }}
                    </th>
                    <th
                        scope="col"
                        class="makers-card__all"
                    >
                        All microbes together
                    </th>
                </tr>
            </thead>
            <tbody v-if="openedMicrobe">
                <tr>
                    <td :colspan="width">
                        <slot
                            name="microbe"
                            :microbe="openedMicrobe"
                        />
                    </td>
                </tr>
            </tbody>
            <tbody
                v-for="{ pathway, parts } of table.rows"
                :key="pathway.key"
            >
                <tr>
                    <th scope="row">
                        <button
                            type="button"
                            class="ui-link"
                            :aria-expanded="opened === pathway.key"
                            @click="toggle(pathway.key)"
                        >
                            {{ pathway.name }}
                        </button>
                        <span
                            v-if="pathway.otherNames.length > 0"
                            class="makers-card__others"
                        >
                            also {{ pathway.otherNames.join(", ") }}: the same proteins
                        </span>
                    </th>
                    <td
                        v-for="(part, i) of parts"
                        :key="i"
                        class="makers-card__microbe"
                    >
                        <maker-discs v-bind="part" />
                    </td>
                    <td>
                        <share-change
                            :averages="pathway.averages"
                            :change="pathway.change"
                        />
                    </td>
                </tr>
                <tr v-if="opened === pathway.key">
                    <td :colspan="width">
                        <slot
                            name="pathway"
                            :pathway="pathway"
                            :kind="kind"
                        />
                    </td>
                </tr>
            </tbody>
        </study-table>

        <template #footer>
            <ul class="makers-card__legend">
                <li
                    v-for="{ text, averages, change } of legend"
                    :key="text"
                >
                    <maker-discs
                        :averages="averages"
                        :change="change"
                        :largest="1"
                        aria-hidden="true"
                    />
                    {{ text }}
                </li>
            </ul>
            The larger the disc, the more protein. Compare the sizes within one row.
            <template v-if="microbes.length > COLUMNS">
                These are the {{ COLUMNS }} largest of {{ formatNumber(microbes.length) }}
                {{ kind === "species" ? "species" : "families" }}.
            </template>
            <button
                v-if="all.length > FIRST_ROWS"
                type="button"
                class="ui-link makers-card__more"
                @click="showsAll = !showsAll"
            >
                {{ showsAll ? "Show fewer pathways" : `Show all ${formatNumber(all.length)} pathways` }}
            </button>
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import MakerDiscs from "@/components/analysis/study/makers/MakerDiscs.vue";
import { makerRows, REST } from "@/components/analysis/study/makers/ShownPathway";
import type { MicrobeKind, ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText, shortName } from "@/logic/processors/study/ChangeWords";
import { formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** For every pathway how much of it each species or family makes, in both groups. */
const props = defineProps<{
    /** All pathways, the largest one first. */
    pathways: ShownPathway[];
    /** The pathways that change clearly. */
    clear: ShownPathway[];
    /** The largest one first. */
    species: ShownSpecies[];
    families: ShownFamily[];
}>();

defineSlots<{
    /** The details of a pathway, below its row. */
    pathway: (props: { pathway: ShownPathway, kind: MicrobeKind }) => unknown;
    /** The details of a species or family, below its name. */
    microbe: (props: { microbe: ShownSpecies | ShownFamily }) => unknown;
}>();

const study = useStudyStore();

type Rows = "clear" | "largest";
const ROWS: { value: Rows, title: string }[] = [
    { value: "clear", title: "Clear changes" }, { value: "largest", title: "Largest pathways" }
];
const rows = ref<Rows>(props.clear.length > 0 ? "clear" : "largest");
const all = computed(() => rows.value === "clear" ? props.clear : props.pathways);

const KINDS: { value: MicrobeKind, title: string }[] = [
    { value: "species", title: "Species" }, { value: "family", title: "Families" }
];
const kind = ref<MicrobeKind>(props.species.length > 0 ? "species" : "family");
const microbes = computed(() => kind.value === "species" ? props.species : props.families);

/** The number of species or families in the table. More of them do not fit next to each other. */
const COLUMNS = 6;
const columns = computed(() => microbes.value.slice(0, COLUMNS));

/** The number of pathways in the table, until the user asks for all of them. */
const FIRST_ROWS = 8;
const showsAll = ref(false);
watch(rows, () => showsAll.value = false);
const shown = computed(() => showsAll.value ? all.value : all.value.slice(0, FIRST_ROWS));

const view = computed(() => `${rows.value} ${kind.value}`);

const table = computed(() => makerRows(shown.value, kind.value, columns.value));
/** The number of columns: the name, the microbes, the rest and the sum. */
const width = computed(() => columns.value.length + (table.value.hasRest ? 3 : 2));

/** The pathway, or the species or family, with its details open. */
const opened = ref<string | NcbiId | undefined>(all.value[0]?.key);
const openedMicrobe = computed(() => columns.value.find(({ id }) => id === opened.value));
const toggle = (name: string | NcbiId) => opened.value = opened.value === name ? undefined : name;

interface LegendItem {
    text: string;
    averages: [number, number];
    change?: { change: number, isClear: boolean };
}
const legend = computed((): LegendItem[] => [
    { text: `amount in ${study.firstGroup!.name}`, averages: [0.45, 0] },
    { text: `amount in ${study.secondGroup!.name}`, averages: [0, 0.55] },
    { text: "clearly more", averages: [0.2, 1], change: { change: 1, isClear: true } },
    { text: "clearly less", averages: [1, 0.15], change: { change: -1, isClear: true } },
    { text: "not clear", averages: [0.8, 0.7] }
]);
</script>

<style scoped>
.makers-card__pathway {
    width: 210px;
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

.makers-card__microbe > span {
    display: block;
    font-weight: 400;
    white-space: nowrap;
}

.makers-card__all {
    width: 190px;
}

.makers-card__species {
    font-style: italic;
}

.study-table .ui-link {
    font-weight: 500;
    text-align: inherit;
}

tbody :is(th, td) {
    vertical-align: middle;
}

.makers-card__others {
    display: block;
    margin-top: 2px;
    font-size: 13px;
    line-height: 17px;
    color: var(--ui-text-muted);
}

.makers-card__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 20px;
    margin: 0 0 4px;
    padding: 0 !important;
    list-style: none;
}

.makers-card__legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
}

.makers-card__legend .maker-discs {
    width: 18px;
    height: 18px;
}

.makers-card__more {
    display: block;
    margin-top: 4px;
}

@container (max-width: 480px) {
    .makers-card__pathway {
        width: 130px;
    }
}
</style>
