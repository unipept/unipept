<template>
    <report-card
        id="pairs"
        title="Differences"
        result="Every dot is a pair of samples. 0% means the same, 100% means nothing in common"
        :view="by"
    >
        <template #actions="{ compact }">
            <control-segments
                v-if="hasPathways"
                key="by"
                v-model="by"
                :items="[{ value: 'species', title: 'By species' }, { value: 'pathways', title: 'By pathways' }]"
                :collapsed="compact"
                aria-label="Compare the samples"
            />
            <figure-download
                key="download"
                :figure="() => figure"
                :name="`sample_differences_${by}`"
            />
        </template>
        <div
            ref="figure"
            class="pairs-card__lanes"
        >
            <pair-lanes :pairs="pairs" />
        </div>
    </report-card>
</template>

<script setup lang="ts">
import { useTemplateRef } from "vue";
import PairLanes from "@/components/analysis/study/alike/PairLanes.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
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

const figure = useTemplateRef("figure");
</script>

<style scoped>
.pairs-card__lanes {
    padding: 12px 16px;
}
</style>
