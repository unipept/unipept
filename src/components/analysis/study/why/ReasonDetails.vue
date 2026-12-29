<template>
    <detail-columns>
        <detail-block
            title="Which reason is larger?"
            :facts="facts"
        >
            <template #answer>
                <reason-answer
                    :reason="reason"
                    :name-of="nameOf"
                />
            </template>
            <template #note>In proteins of every 100. Together, they are the whole change.</template>
        </detail-block>
        <detail-block
            title="Is that reason really larger?"
            :facts="reasonFacts"
        >
            <template #answer>{{ reason.reason ? "Probably" : "We cannot tell" }}</template>
            <template #note>
                One reason is clearly larger when the corrected p-value is at most {{ ERROR_RATE }}.
                <template v-if="reason.reason === 'both'">
                    That is so here, but it is less than two thirds of the change, so we name both.
                </template>
                <template v-else-if="!reason.reason && reason.correctedReasonPValue <= ERROR_RATE">
                    That is so here, but we do not know enough of the change to name it.
                </template>
            </template>
        </detail-block>
        <chance-details
            :change="reason"
            :tests="plural(tested, 'pathway', 'pathways')"
        />
        <other-names
            v-if="reason.otherNames.length > 0"
            title="Pathways with the same proteins"
            :names="reason.otherNames.map(name => ({ name }))"
        />
    </detail-columns>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import ChanceDetails from "@/components/analysis/study/ChanceDetails.vue";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import OtherNames from "@/components/analysis/study/OtherNames.vue";
import ReasonAnswer from "@/components/analysis/study/why/ReasonAnswer.vue";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import { chanceFacts, correctedFact, partNumber } from "@/logic/processors/study/ChangeWords";
import type { Reason } from "@/logic/processors/study/PathwayReasons";
import { plural } from "@/logic/utils/Formatting";

/** The size of both reasons for the change of a pathway, and the tests of the change and of the difference between them. */
const props = defineProps<{
    reason: ShownReason;
    /** The number of pathways that were tested. */
    tested: number;
    /** The number of pathways of which the reasons were compared. */
    compared: number;
    /** The name of a species or family. */
    nameOf: (id: NcbiId) => string;
}>();

const sumOf = (reason: Reason) => partNumber(d3.sum(props.reason.contributions, part => part[reason]));
const facts = computed(() => [
    { name: "How many there are", value: sumOf("number") },
    { name: "What each makes", value: sumOf("making") },
    ...props.reason.unknown === 0 ? [] : [{ name: "Unknown or rare microbes", value: partNumber(props.reason.unknown) }]
]);
const reasonFacts = computed(() => [
    ...chanceFacts(props.reason.reasonPValue, "Equally large reasons give this in"),
    correctedFact(props.reason.correctedReasonPValue, plural(props.compared, "pathway", "pathways"))
]);
</script>
