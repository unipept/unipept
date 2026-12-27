<template>
    <span class="share-change">
        <span class="share-change__shares">
            <span class="share-change__mark">
                <change-mark
                    v-if="change?.isClear"
                    :more="change.change > 0"
                />
            </span>
            {{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}
        </span>
        <span class="share-change__words">
            <slot name="before" />{{ words }}<slot name="after" />
        </span>
    </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { shareText, timesText, verdictText } from "@/logic/processors/study/ChangeWords";
import useStudyStore from "@/store/StudyStore";

/** How the share of something changes between the two groups, in numbers and in words. */
const props = defineProps<{
    /** The average share in each group. */
    averages: [number, number];
    /** The result of the test. Not there when there is too little to test. */
    change?: Pick<AmountChange<unknown>, "change" | "isClear">;
}>();

const study = useStudyStore();

const words = computed(() => {
    const times = timesText(...props.averages, [study.firstGroup!.name, study.secondGroup!.name]);
    return study.canTest ? `${times}, ${verdictText(props.change)}` : times;
});
</script>

<style scoped>
.share-change {
    display: flex;
    flex-direction: column;
}

.share-change__shares {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-weight: 500;
    color: var(--ui-text-strong);
    white-space: nowrap;
}

/* Without a mark its place stays, so that the numbers of the rows are below each other. */
.share-change__mark {
    flex: none;
    display: inline-flex;
    width: 11px;
}

.share-change__words {
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}
</style>
