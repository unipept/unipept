<template>
    <detail-block
        :title="title"
        :facts="change ? [{ name: 'The typical sample', value: sizeText(change.change) }] : []"
    >
        <template #answer>
            <change-mark
                v-if="change?.isClear"
                :more="change.change > 0"
            />
            {{ shares.averages.map(shareText).join(" → ") }}
        </template>
        <span class="sample-details__times">
            {{ timesText(...shares.averages, [study.firstGroup!.name, study.secondGroup!.name]) }}
        </span>
        <share-strip
            :first="shares.first"
            :second="shares.second"
        />
        <card-legend groups />
        <template #note>
            <slot />
        </template>
    </detail-block>
</template>

<script setup lang="ts">
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import { shareText, sizeText, timesText } from "@/logic/processors/study/ChangeWords";
import type { SampleShares } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** The share of something: the average of both groups, and every sample. The slot says what it is a share of. */
withDefaults(defineProps<{
    shares: SampleShares;
    title?: string;
    /** The result of the test. */
    change?: { change: number, isClear: boolean };
}>(), {
    title: "How much is there?",
    change: undefined
});

const study = useStudyStore();
</script>

<style scoped>
.sample-details__times {
    font-size: 14px;
    line-height: 20px;
}

.share-strip {
    width: 100%;
    max-width: 320px;
    margin-top: 10px;
}

.card-legend {
    padding: 6px 0 0;
}
</style>
