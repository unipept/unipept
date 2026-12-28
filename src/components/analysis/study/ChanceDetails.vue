<template>
    <div>
        <h3>Can it be chance?</h3>
        <template v-if="change">
            <p>{{ explain(change.pValue) }}</p>
            <p>{{ correctionText(tests, change.correctedPValue) }}</p>
            <p v-if="!change.isClear && change.correctedPValue <= ERROR_RATE">
                It is not clear, because it is less than 1.5 times more or less.
            </p>
        </template>
        <p v-else-if="study.canTest">There is too little of it in both groups to tell.</p>
        <p v-else>We cannot tell. That needs at least three samples in each group.</p>
    </div>
</template>

<script setup lang="ts">
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { chanceText, correctionText } from "@/logic/processors/study/ChangeWords";
import useStudyStore from "@/store/StudyStore";

/** What the test says about one change, as a block of the details. */
withDefaults(defineProps<{
    /** The result of the test. Not there when there is too little to test, or when the groups are too small. */
    change?: Omit<AmountChange<unknown>, "key">;
    /** What was tested together with it, for example "4 species". */
    tests: string;
    /** Says in words what the p-value means. */
    explain?: (pValue: number) => string;
}>(), {
    change: undefined,
    explain: chanceText
});

const study = useStudyStore();
</script>
