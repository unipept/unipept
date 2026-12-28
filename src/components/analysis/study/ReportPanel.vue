<template>
    <report-card
        id="your-report"
        title="Your report"
        class="report-panel"
        aria-labelledby="your-report"
    >
        <div class="report-panel__groups">
            <div
                v-for="{ name, samples, second } of sides"
                :key="String(second)"
                class="report-panel__group"
            >
                <group-mark :second="second" />
                <div>
                    <strong>{{ name }}</strong>
                    <span>{{ plural(samples, "sample", "samples") }}</span>
                </div>
            </div>
        </div>
        <report-start />
    </report-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ReportStart from "@/components/analysis/study/ReportStart.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The two chosen groups, and the button that starts their analysis, for a page that needs a report. */
const study = useStudyStore();

const sides = computed(() => [
    { name: study.firstGroup?.name, samples: study.firstSamples.length, second: false },
    { name: study.secondGroup?.name, samples: study.secondSamples.length, second: true }
]);
</script>

<style scoped>
.report-panel {
    container-type: inline-size;
}

.report-panel__groups {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 40px;
    padding: 16px 16px 4px;
    font-size: 14px;
}

.report-panel__group {
    display: flex;
    gap: 10px;
    line-height: 20px;
}

.report-panel__group > .group-mark {
    margin-top: 3px;
}

.report-panel__group strong {
    display: block;
    font-weight: 500;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.report-panel__group span {
    color: var(--ui-text-muted);
}
</style>
