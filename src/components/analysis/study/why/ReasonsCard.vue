<template>
    <report-card
        id="reasons"
        title="Reasons"
        result="The largest change first. Compare the two bars within one pathway"
    >
        <template #actions="{ compact }">
            <control-segments
                v-if="hasSpecies"
                key="kind"
                v-model="kind"
                :items="MICROBE_KINDS"
                :collapsed="compact"
                aria-label="Colour of the bars"
            />
            <control-filter-field
                v-if="canSearch"
                key="search"
                v-model="search"
                placeholder="Find a pathway"
                aria-label="Find a pathway"
            />
            <figure-download
                v-if="shown.length > 0"
                key="download"
                :figure="() => figure"
                :name="`reasons_${kind}`"
            />
            <table-download
                v-if="shown.length > 0"
                key="table"
                :table="() => reasonsTable(reasons, nameOf, study)"
                name="reasons"
            />
        </template>

        <div ref="figure">
            <card-legend
                :colors="legend"
                :colors-title="kind === 'species' ? 'Species' : 'Families'"
            >
                <legend-group title="Bars">
                    <li><bar-mark /> {{ LANES[0].title }}</li>
                    <li><bar-mark lower /> {{ LANES[1].title }}</li>
                </legend-group>
            </card-legend>
            <study-table
                class="reasons-card__table"
                :min-width="820"
            >
                <thead>
                    <tr>
                        <th scope="col">Pathway</th>
                        <th scope="col">Part of all microbes</th>
                        <th scope="col"><reason-bars /></th>
                        <th scope="col">Reason</th>
                        <td />
                    </tr>
                </thead>
                <details-row
                    v-for="reason of shown"
                    :key="reason.key"
                    :open="opened === reason.key"
                    :name="reason.name"
                    :columns="4"
                    @update:open="opened = $event ? reason.key : undefined"
                >
                    <th scope="row">
                        <span class="study-table__name">{{ reason.name }}</span>
                        <span
                            v-if="reason.otherNames.length > 0"
                            class="study-table__note"
                        >
                            {{ otherPathwaysText(reason.otherNames.length) }}
                        </span>
                    </th>
                    <td>
                        <share-change
                            :averages="reason.averages"
                            :change="reason"
                        />
                    </td>
                    <td><reason-bars :parts="reason.parts[kind]" /></td>
                    <td>
                        <span class="study-table__name">{{ reasonText(reason) }}</span>
                        <span
                            v-if="mainOf(reason)"
                            class="study-table__note"
                        >
                            mostly
                            <taxon-name
                                :text="shortName(nameOf(mainOf(reason)!.species ?? mainOf(reason)!.family))"
                                :is-species="mainOf(reason)!.species !== undefined"
                            />
                        </span>
                    </td>
                    <template #details>
                        <reason-details
                            :reason="reason"
                            :tested="tested"
                            :compared="reasons.length"
                            :name-of="nameOf"
                        />
                    </template>
                </details-row>
            </study-table>
        </div>
        <card-message v-if="found.length === 0">No pathway matches “{{ search }}”.</card-message>
        <list-pager
            v-model="page"
            :total="found.length"
            :size="ROWS"
            rows="pathways"
        />

        <template #footer>
            A microbe that becomes much more or less common only counts as making more or less when its own peptides
            show it. Of a very rare microbe, we cannot tell what each one makes.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, ref, useTemplateRef } from "vue";
import BarMark from "@/components/analysis/study/BarMark.vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import CardMessage from "@/components/analysis/study/CardMessage.vue";
import DetailsRow from "@/components/analysis/study/DetailsRow.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import LegendGroup from "@/components/analysis/study/LegendGroup.vue";
import ListPager from "@/components/analysis/study/ListPager.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import ReasonBars from "@/components/analysis/study/why/ReasonBars.vue";
import ReasonDetails from "@/components/analysis/study/why/ReasonDetails.vue";
import { isDrawn, LANES, widthScale } from "@/components/analysis/study/why/reasonLanes";
import { MICROBE_KINDS } from "@/components/analysis/study/who/ShownTaxon";
import type { MicrobeKind } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import { reasonsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlFilterField from "@/components/shared/controls/ControlFilterField.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import useShownRows from "@/composables/useShownRows";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { otherPathwaysText, shortName } from "@/logic/processors/study/ChangeWords";
import { mainMicrobes, reasonText } from "@/logic/processors/study/ReasonWords";
import useStudyStore from "@/store/StudyStore";

/** The pathways that change clearly, each with the reason: how many microbes there are, or what each of them makes. */
const props = defineProps<{
    /** The largest change first. */
    reasons: ShownReason[];
    /** The number of pathways that were tested. */
    tested: number;
    /** The name of a species or family. */
    nameOf: (id: NcbiId) => string;
}>();

const study = useStudyStore();

const hasSpecies = computed(() => props.reasons.some(({ parts }) => parts.species.some(({ isSpecies }) => isSpecies)));
const kind = ref<MicrobeKind>(hasSpecies.value ? "species" : "family");

/** The number of pathways on a page of the table. */
const ROWS = 8;
const { search, page, canSearch, found, shown } =
    useShownRows(() => props.reasons, ROWS, ({ name, otherNames }) => [name, ...otherNames]);
const figure = useTemplateRef("figure");

/** The pathway with its details open. */
const opened = ref<string>();

/** The microbe that adds most, when there is one clear reason. */
const mainOf = (reason: ShownReason) =>
    reason.reason === "number" || reason.reason === "making" ? mainMicrobes(reason)[reason.reason] : undefined;

/** The microbes in the bars, in the order of their colours. */
const legend = computed(() => {
    const parts = shown.value.flatMap(reason => {
        const widthOf = widthScale(reason.parts[kind.value]);
        return reason.parts[kind.value]
            .filter(({ number, making }) => isDrawn(widthOf(number)) || isDrawn(widthOf(making)));
    });
    return [...new Map(d3.sort(parts, ({ place }) => place).map(part => [part.color, part])).values()];
});
</script>

<style scoped>
.reasons-card__table thead th:nth-child(1) {
    width: 30%;
}

.reasons-card__table thead th:nth-child(2) {
    width: 21%;
}

.reasons-card__table thead th:nth-child(4) {
    width: 21%;
}

.reasons-card__table tbody :is(th, td) {
    vertical-align: middle;
}
</style>
