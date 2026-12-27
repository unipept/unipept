<template>
    <report-card
        id="reasons"
        title="The reason for every clear change"
        result="The colour says which microbe. The bars of one pathway add up to its change"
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

        <ul class="reasons-card__legend">
            <li
                v-for="{ name, color, isSpecies } of legend"
                :key="name"
            >
                <span :style="{ background: color }" />
                <component :is="isSpecies ? 'em' : 'span'">{{ name }}</component>
            </li>
        </ul>
        <study-table
            class="reasons-card__table"
            :min-width="820"
        >
            <thead>
                <tr>
                    <th scope="col">Pathway, part of all microbes</th>
                    <th scope="col"><reason-bars /></th>
                    <th scope="col">The reason</th>
                </tr>
            </thead>
            <tbody
                v-for="reason of shown"
                :key="reason.key"
            >
                <tr>
                    <th scope="row">
                        <span class="reasons-card__name">{{ reason.name }}</span>
                        <share-change
                            :averages="reason.averages"
                            :change="reason"
                        />
                        <span
                            v-if="reason.otherNames.length > 0"
                            class="reasons-card__others"
                        >
                            also {{ reason.otherNames.join(", ") }}: the same proteins
                        </span>
                    </th>
                    <td><reason-bars :parts="reason.parts[kind]" /></td>
                    <td>
                        <reason-answer
                            :reason="reason"
                            :name-of="nameOf"
                        />
                        <button
                            type="button"
                            class="ui-link reasons-card__more"
                            :aria-expanded="opened === reason.key"
                            @click="opened = opened === reason.key ? undefined : reason.key"
                        >
                            {{ opened === reason.key ? "Hide the details" : "Details" }}
                        </button>
                    </td>
                </tr>
                <tr v-if="opened === reason.key">
                    <td colspan="3">
                        <reason-details
                            :reason="reason"
                            :tested="tested"
                            :compared="reasons.length"
                        />
                    </td>
                </tr>
            </tbody>
        </study-table>

        <template #footer>
            Compare the bars within one pathway: every pathway has its own scale. A microbe that becomes much more or less
            common only counts as making more or less when its own peptides prove it.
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
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import ReasonAnswer from "@/components/analysis/study/why/ReasonAnswer.vue";
import ReasonBars from "@/components/analysis/study/why/ReasonBars.vue";
import ReasonDetails from "@/components/analysis/study/why/ReasonDetails.vue";
import { isDrawn, widthScale } from "@/components/analysis/study/why/reasonLanes";
import type { MicrobeKind, ShownReason } from "@/components/analysis/study/why/ShownReason";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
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
.reasons-card__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    margin: 0;
    padding: 12px 16px 4px !important;
    list-style: none;
}

.reasons-card__legend li {
    display: inline-flex;
    font-size: 13px;
    line-height: 20px;
    color: var(--ui-text-muted);
    align-items: center;
    gap: 7px;
}

.reasons-card__legend li > span:first-child {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.reasons-card__table thead th:nth-child(1) {
    width: 29%;
}

.reasons-card__table thead th:nth-child(2) {
    width: 42%;
}

.reasons-card__table tbody tr:first-child > td {
    vertical-align: middle;
}

.reasons-card__name {
    display: block;
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.reasons-card__others {
    display: block;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.reasons-card__more {
    font-size: 13px;
}

.reasons-card__all {
    display: block;
    margin-top: 6px;
    font-size: 14px;
}
</style>
