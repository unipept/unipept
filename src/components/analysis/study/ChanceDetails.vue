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
            This is Welch’s t-test on the typical {{ typical }}, with the correction of Benjamini and Hochberg. Clear means:
            a corrected p-value of at most {{ ERROR_RATE }}, at least 1.5 times more or less, and at least half of that in
            the average too.
            <template v-if="testedTimes">The test is whether it changes more than {{ testedTimes }} times.</template>
            <slot />
        </template>
        <template
            v-else
            #note
        >
            {{ study.canTest
                ? "There is too little to test."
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
    /** The test is whether it changes more than this. Without it, the test is whether it changes at all. */
    testedTimes?: number;
}>();

const study = useStudyStore();

const cause = computed(() => props.testedTimes === undefined
    ? props.cause
    : `When it really changes ${props.testedTimes} times, chance gives this in`);
const facts = computed(() => props.change
    ? [...chanceFacts(props.change.pValue, cause.value), correctedFact(props.change.correctedPValue, props.tests)]
    : []);
const answer = computed(() => {
    if (!props.change) {
        return "We cannot tell";
    }
    if (props.change.isClear) {
        return "Probably not: it is a clear change";
    }
    if (props.change.correctedPValue > ERROR_RATE) {
        return props.testedTimes === undefined ? "Yes, it can" : `Perhaps: it may change ${props.testedTimes} times or less`;
    }
    return isLargeChange(props.change.change)
        ? "Probably not, but the average hardly shows it"
        : "Probably not, but it is a small change";
});
</script>
