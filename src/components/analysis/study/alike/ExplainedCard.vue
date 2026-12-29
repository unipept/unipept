<template>
    <report-card
        id="explained"
        title="Effect of the groups"
        result="How much of all differences the groups explain. It is 100% if all samples of a group are the same"
        :view="by"
    >
        <template #actions>
            <details-toggle
                key="details"
                :open="showsDetails"
                label="Details of the effect of the groups"
                @click="showsDetails = !showsDetails"
            />
        </template>

        <card-legend>
            <legend-group title="Differences">
                <li
                    v-for="{ share, color, text } of parts"
                    :key="text"
                    class="explained-card__part"
                >
                    <span :style="{ background: color }" />
                    <span><strong>{{ share }}%</strong> {{ text }}</span>
                </li>
            </legend-group>
        </card-legend>
        <div class="explained-card">
            <div
                class="explained-card__bar"
                aria-hidden="true"
            >
                <span
                    v-for="{ share, color } of parts"
                    :key="color"
                    :style="{ flexGrow: share, background: color }"
                />
            </div>
            <detail-columns v-if="showsDetails">
                <detail-block
                    title="Can it be chance?"
                    :facts="chanceFacts(differences.pValue, 'Groups that do not matter give this in')"
                >
                    <template #answer>{{ differences.pValue <= ERROR_RATE ? "Probably not" : "Yes, it can" }}</template>
                    <template #note>We say that the groups differ when the p-value is at most {{ ERROR_RATE }}.</template>
                </detail-block>
                <detail-block title="How do we get this number?">
                    <p>{{ methodText }}</p>
                    <template #note>Groups that do not matter explain about {{ byChance }} on average.</template>
                </detail-block>
            </detail-columns>
        </div>
    </report-card>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, ref } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import DetailsToggle from "@/components/analysis/study/DetailsToggle.vue";
import LegendGroup from "@/components/analysis/study/LegendGroup.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import { chanceFacts, percentText } from "@/logic/processors/study/ChangeWords";
import type { SampleDifferences, StudyDifferences } from "@/logic/processors/study/SampleDifferences";
import { formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The part of all differences between the samples that comes from the groups. */
const props = defineProps<{
    differences: SampleDifferences;
    /** What the samples are compared by. */
    by: keyof StudyDifferences;
}>();

const study = useStudyStore();

const showsDetails = ref(false);

const parts = computed(() => {
    const between = Math.round(100 * props.differences.explained);
    return [
        { share: between, color: "var(--ui-data)", text: "between the groups" },
        { share: 100 - between, color: "var(--ui-taxon-other)", text: "between samples of the same group" }
    ];
});

const isAllTheSame = computed(() => d3.max(props.differences.distances.flat())! < 1e-6);
/** What groups without any effect would explain on average. */
const byChance = computed(() => percentText(1 / (props.differences.distances.length - 1)));

const methodText = computed(() => {
    const { distances, ways, tried } = props.differences;
    const haveEqualSizes = study.firstSamples.length === study.secondSamples.length;
    const start = `This is PERMANOVA on Bray-Curtis distances${haveEqualSizes ? "" : ", in a form that also "
        + "holds when the smaller group varies more"}. We compare the ${props.by} of all ${distances.length} samples.`;
    if (isAllTheSame.value) {
        return `${start} They are all the same, so there is nothing to test.`;
    }
    if (tried === 0) {
        return `${start} The usual way is to divide the samples in two in all possible ways, and to count how often the `
            + `groups differ as much. With three samples in each group there are only ${ways} ways, so the rarest result `
            + `is 1 of ${ways}. That is why we calculate it here. Not everybody agrees with that shortcut. With four `
            + "samples in each group, it is not needed.";
    }
    const how = tried === ways ? `all ${formatNumber(ways)} possible ways` : `${formatNumber(tried)} random ways`;
    return `${start} Then we divide the samples in two groups in ${how}, and count how often these groups differ as much as `
        + "the real ones.";
});
</script>

<style scoped>
.explained-card {
    container-type: inline-size;
    padding: 8px 16px 16px;
}

.explained-card__bar {
    display: flex;
    gap: 2px;
    height: 28px;
    overflow: hidden;
    border-radius: 4px;
}

.explained-card__bar > span {
    flex-basis: 0;
}

.explained-card__part > span:first-child {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.explained-card__part strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}

.explained-card .detail-columns {
    margin-top: 14px;
    left: 0;
    max-width: none;
}
</style>
