<template>
    <report-card
        id="pairs"
        title="Differences"
        result="Every dot is a pair of samples. 0% means the same, 100% means nothing in common"
        :view="by"
    >
        <template
            v-if="hasPathways"
            #actions="{ compact }"
        >
            <control-segments
                key="by"
                v-model="by"
                :items="[{ value: 'species', title: 'By species' }, { value: 'pathways', title: 'By pathways' }]"
                :collapsed="compact"
                aria-label="Compare the samples"
            />
        </template>
        <div class="pairs-card__lanes">
            <pair-lanes :pairs="pairs" />
        </div>
    </report-card>
</template>

<script setup lang="ts">
import PairLanes from "@/components/analysis/study/alike/PairLanes.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { PairsPerKind, StudyDifferences } from "@/logic/processors/study/SampleDifferences";

/** How much the samples within a group differ, next to how much those of different groups do. */
defineProps<{
    pairs: PairsPerKind;
    hasPathways: boolean;
}>();

/** What the samples are compared by. */
const by = defineModel<keyof StudyDifferences>("by", { required: true });
</script>

<style scoped>
.pairs-card__lanes {
    padding: 12px 16px;
}
</style>
