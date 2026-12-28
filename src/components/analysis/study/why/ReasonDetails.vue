<template>
    <detail-columns>
        <div>
            <h3>Can the change be chance?</h3>
            <p>{{ chanceText(reason.pValue) }}</p>
            <p>{{ correctionText(plural(tested, "pathway", "pathways"), reason.correctedPValue) }}</p>
        </div>
        <div>
            <h3>Which reason is larger?</h3>
            <reason-answer
                :reason="reason"
                :name-of="nameOf"
            />
            <p>
                What each makes: {{ partText(sumOf("making")) }}. How many there are: {{ partText(sumOf("number")) }}.
                <template v-if="reason.unknown !== 0">Of unknown microbes: {{ partText(reason.unknown) }}.</template>
            </p>
            <p>{{ reasonChanceText(reason.reasonPValue) }}</p>
            <p>{{ correctionText(plural(compared, "pathway", "pathways"), reason.correctedReasonPValue) }}</p>
            <p v-if="reason.reason === 'both'">
                So one reason is clearly larger. But it is less than two thirds of the change, so we name both.
            </p>
        </div>
        <other-names
            v-if="reason.otherNames.length > 0"
            title="Pathways with the same proteins"
            :names="reason.otherNames.map(name => ({ name }))"
        />
    </detail-columns>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import OtherNames from "@/components/analysis/study/OtherNames.vue";
import ReasonAnswer from "@/components/analysis/study/why/ReasonAnswer.vue";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { chanceText, correctionText, partText, reasonChanceText } from "@/logic/processors/study/ChangeWords";
import type { Reason } from "@/logic/processors/study/PathwayReasons";
import { plural } from "@/logic/utils/Formatting";

/** The tests behind one line of the table: that of the change, and that of the difference between the two reasons. */
const props = defineProps<{
    reason: ShownReason;
    /** The number of pathways that were tested. */
    tested: number;
    /** The number of pathways of which the reasons were compared. */
    compared: number;
    /** The name of a species or family. */
    nameOf: (id: NcbiId) => string;
}>();

const sumOf = (reason: Reason) => d3.sum(props.reason.contributions, part => part[reason]);
</script>
