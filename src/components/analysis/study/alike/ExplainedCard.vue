<template>
    <report-card
        id="explained"
        title="Do the groups explain the differences?"
        result="If all samples of a group were the same, it would be 100%"
        :view="by"
    >
        <template #actions>
            <button
                key="details"
                type="button"
                class="ui-link explained-card__toggle"
                :aria-expanded="showsDetails"
                @click="showsDetails = !showsDetails"
            >
                {{ showsDetails ? "Hide the details" : "Details" }}
            </button>
        </template>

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
            <ul>
                <li
                    v-for="{ share, color, text } of parts"
                    :key="text"
                >
                    <span :style="{ background: color }" />
                    <span><strong>{{ share }}%</strong> {{ text }}</span>
                </li>
            </ul>
            <detail-columns v-if="showsDetails">
                <div>
                    <h3>Can it be chance?</h3>
                    <p>{{ groupsChanceText(differences.pValue) }}</p>
                </div>
                <div>
                    <h3>How do we get this number?</h3>
                    <p>{{ methodText }}</p>
                </div>
            </detail-columns>
        </div>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import { groupsChanceText } from "@/logic/processors/study/ChangeWords";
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

const showsDetails = ref(true);

const parts = computed(() => {
    const between = Math.round(100 * props.differences.explained);
    return [
        { share: between, color: "var(--ui-data)", text: "between the groups" },
        { share: 100 - between, color: "var(--ui-taxon-other)", text: "between samples of the same group" }
    ];
});

const methodText = computed(() => {
    const { distances, ways, tried } = props.differences;
    const start = `We compare the ${props.by} of all ${distances.length} samples.`;
    if (tried === 0) {
        return `${start} The usual way is to divide the samples in two in all possible ways, and to count how often the `
            + `groups explain as much. With three samples in each group there are only ${ways} ways, so the rarest result `
            + `is 1 of ${ways}. That is why we calculate it here. Not everybody agrees with that shortcut. With four `
            + "samples in each group, it is not needed.";
    }
    const how = tried === ways ? `all ${formatNumber(ways)} possible ways` : `${formatNumber(tried)} random ways`;
    return `${start} Then we divide the samples in two groups in ${how}, and count how often these groups explain as much `
        + "as the real ones."
        + (study.firstSamples.length === study.secondSamples.length ? "" : " Your groups are not equally large. Then a group with more variation can also give a "
            + "low p-value.");
});
</script>

<style scoped>
.explained-card__toggle {
    font-size: 14px;
}

.explained-card {
    container-type: inline-size;
    padding: 14px 16px 16px;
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

.explained-card ul {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 28px;
    margin: 10px 0 12px;
    padding: 0 !important;
    list-style: none;
}

.explained-card li {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    line-height: 22px;
}

.explained-card li > span:first-child {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 3px;
}

.explained-card strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}

.explained-card .detail-columns {
    left: 0;
    max-width: none;
}
</style>
