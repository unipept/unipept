<template>
    <report-card
        id="reasons"
        title="Reasons"
        result="Two bars for each pathway that changes clearly. Compare them within one pathway"
    >
        <template
            v-if="hasSpecies"
            #actions="{ compact }"
        >
            <control-segments
                key="kind"
                v-model="kind"
                :items="KINDS"
                :collapsed="compact"
                aria-label="Colour of the bars"
            />
        </template>

        <card-legend :colors="legend">
            <li>Upper bar: {{ LANES[0].title }}. Lower bar: {{ LANES[1].title }}.</li>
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
                        mostly <component :is="mainOf(reason)!.species ? 'em' : 'span'">{{
                            shortName(nameOf(mainOf(reason)!.species ?? mainOf(reason)!.family)) }}</component>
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

        <template #footer>
            A microbe that becomes much more or less common only counts as making more or less when its own peptides
            prove it.
            <button
                v-if="reasons.length > ROWS"
                type="button"
                class="ui-link reasons-card__all"
                @click="showsAll = !showsAll"
            >
                {{ showsAll ? `Show the ${ROWS} largest changes` : `Show all ${formatNumber(reasons.length)} changes` }}
            </button>
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import DetailsRow from "@/components/analysis/study/DetailsRow.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import ReasonBars from "@/components/analysis/study/why/ReasonBars.vue";
import ReasonDetails from "@/components/analysis/study/why/ReasonDetails.vue";
import { isDrawn, LANES, widthScale } from "@/components/analysis/study/why/reasonLanes";
import type { MicrobeKind, ShownReason } from "@/components/analysis/study/why/ShownReason";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { otherPathwaysText, shortName } from "@/logic/processors/study/ChangeWords";
import { mainMicrobes, reasonText } from "@/logic/processors/study/ReasonWords";
import { formatNumber } from "@/logic/utils/Formatting";

/** The pathways that change clearly, each with the reason: how many microbes there are, or what each of them makes. */
const props = defineProps<{
    /** The largest change first. */
    reasons: ShownReason[];
    /** The number of pathways that were tested. */
    tested: number;
    /** The name of a species or family. */
    nameOf: (id: NcbiId) => string;
}>();

const KINDS: { value: MicrobeKind, title: string }[] = [
    { value: "species", title: "Species" }, { value: "family", title: "Families" }
];
const hasSpecies = computed(() => props.reasons.some(({ parts }) => parts.species.some(({ isSpecies }) => isSpecies)));
const kind = ref<MicrobeKind>(hasSpecies.value ? "species" : "family");

/** The number of pathways in the table, until the user asks for all of them. */
const ROWS = 8;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? props.reasons : props.reasons.slice(0, ROWS));

/** The pathway with its details open. At first, that is the largest change. */
const opened = ref<string | undefined>(props.reasons[0]?.key);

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
    return [...new Map(parts.map(part => [part.name, part])).values()].sort((a, b) => a.place - b.place);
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

.reasons-card__all {
    display: block;
    margin-top: 6px;
    font-size: 14px;
}
</style>
