<template>
    <detail-block
        title="Can it be chance?"
        :facts="facts"
    >
        <template #answer>{{ answer }}</template>
        <template
            v-if="change"
            #note
        >
            We test the typical {{ typical }}, so that one that is very different cannot decide alone. The test is that of
            Welch, on logarithms, with the correction of Benjamini and Hochberg. A change is clear when the corrected p-value
            is at most {{ ERROR_RATE }}, there is at least 1.5 times more or less, and the average shows at least half of
            the change too. <slot />
        </template>
        <template
            v-else
            #note
        >
            {{ study.canTest
                ? "There is too little of it in both groups to test."
                : "A test needs at least three samples in each group." }}
        </template>
    </detail-block>
</template>

<script setup lang="ts">
import { computed } from "vue";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import { ERROR_RATE, isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { chanceFacts, correctedFact } from "@/logic/processors/study/ChangeWords";
import useStudyStore from "@/store/StudyStore";

/** What the test says about one change. The slot can add a remark. */
const { typical = "sample", ...props } = defineProps<{
    /** The result of the test. Not there when there is too little to test, or when the groups are too small. */
    change?: Pick<AmountChange<unknown>, "change" | "pValue" | "correctedPValue" | "isClear">;
    /** What was tested together with it, for example "4 species". */
    tests: string;
    /** What gives a difference like this by chance. */
    cause?: string;
    /** What the test looks at. */
    typical?: "sample" | "peptide";
}>();

const study = useStudyStore();

const facts = computed(() => props.change
    ? [...chanceFacts(props.change.pValue, props.cause), correctedFact(props.change.correctedPValue, props.tests)]
    : []);
const answer = computed(() => {
    if (!props.change) {
        return "We cannot tell";
    }
    if (props.change.isClear) {
        return "Probably not: it is a clear change";
    }
    if (props.change.correctedPValue > ERROR_RATE) {
        return "Yes, it can";
    }
    return isLargeChange(props.change.change)
        ? "Probably not, but the average hardly shows it"
        : "Probably not, but it is a small change";
});
</script>
