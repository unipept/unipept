<template>
    <div class="report-start">
        <div
            class="report-start__status"
            aria-live="polite"
        >
            <template v-if="isRunning">
                <span>{{ running.text }}</span>
                <span
                    v-if="isWaiting"
                    class="report-start__count"
                >
                    No answer from the server yet. We are still trying.
                </span>
                <!-- Not read out: it changes too often, and the bar has the same value -->
                <span
                    v-if="running.count"
                    class="report-start__count"
                    aria-hidden="true"
                >
                    {{ running.count }}
                </span>
            </template>
            <template v-else-if="study.isReady">
                <h3
                    ref="heading"
                    tabindex="-1"
                >
                    What we found
                </h3>
                <span>
                    {{ plural(study.parts!.species.length, "species", "species") }} and
                    {{ plural(study.parts!.families.length, "family", "families") }} of microbes
                </span>
            </template>
            <span
                v-if="!isRunning && (!study.isReady || advice.type !== 'success')"
                :class="['report-start__advice', `report-start__advice--${advice.type}`]"
            >
                <v-icon
                    :icon="ICONS[advice.type]"
                    size="20"
                    aria-hidden="true"
                />
                {{ advice.text }}
            </span>
        </div>

        <v-btn
            v-if="study.isReady"
            class="ui-submit ui-submit--large"
            color="secondary"
            variant="flat"
            :to="{ name: 'mpaStudyChanged' }"
        >
            See what changed
        </v-btn>
        <v-btn
            v-else
            class="ui-submit ui-submit--large"
            color="secondary"
            variant="flat"
            :disabled="!study.canCompare"
            :aria-disabled="isRunning"
            :ripple="!isRunning"
            @click="makeReport"
        >
            Make the report
        </v-btn>

        <v-progress-linear
            v-if="isRunning"
            color="var(--ui-action)"
            bg-color="var(--ui-selected)"
            bg-opacity="1"
            height="6"
            rounded
            :aria-label="running.text"
            :aria-valuetext="running.count"
            :indeterminate="!running.count"
            :model-value="study.progress?.count?.done"
            :max="study.progress?.count?.total"
        />
        <ui-callout
            v-if="study.status === AnalysisStatus.Failed"
            type="danger"
            title="The report could not be made"
            role="alert"
        >
            <p>Please try again. You can contact us if the issue persists.</p>
            <details>
                <summary>Technical details</summary>
                <pre>{{ study.analysisError }}</pre>
            </details>
        </ui-callout>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, useTemplateRef, watch } from "vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import type { StudyStep } from "@/logic/processors/study/StudyAnalysis";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useStudyStore from "@/store/StudyStore";

/** The button that starts the analysis of the two chosen groups, beside what can be said about them and how far it is. */
const study = useStudyStore();

const ICONS = { success: "mdi-check-circle-outline", info: "mdi-information-outline", warning: "mdi-alert-outline" };
const advice = computed((): { type: keyof typeof ICONS, text: string } => {
    if (study.firstGroup?.id === study.secondGroup?.id) {
        return { type: "warning", text: "Choose two different groups." };
    }
    if (study.samplesWithoutMatch.length > 0) {
        const names = study.samplesWithoutMatch.map(({ name }) => name).join(", ");
        return { type: "warning", text: `Leave out ${names}: none of their peptides has a match.` };
    }
    if (!study.canCompare) {
        return { type: "warning", text: "Choose at least one sample in each group." };
    }
    if (!study.canTest) {
        const fewest = Math.min(study.firstSamples.length, study.secondSamples.length);
        return {
            type: "info",
            text: `A group of ${plural(fewest, "sample", "samples")} is too small for a test. The report shows what is there, `
                + "but it cannot say which changes are clear."
        };
    }
    return { type: "success", text: "Enough samples for a test." };
});

const isRunning = computed(() => study.status === AnalysisStatus.Running);
const STEPS: Record<StudyStep, string> = {
    matches: "Looking up the peptides",
    matchesOutsideFilter: "Looking up the peptides without a match again, without the filter",
    nearMisses: "Looking up the peptides without a match again, with one amino acid replaced",
    taxa: "Looking up the taxa",
    calculation: "Calculating the amounts"
};
const running = computed((): { text: string, count?: string } => {
    if (study.study) {
        return { text: "Comparing the groups" };
    }
    if (!study.progress) {
        return { text: "Starting the analysis" };
    }
    const { step, number, steps, count } = study.progress;
    const unit = step === "taxa" ? "taxa" : "peptides";
    return {
        text: `Step ${number} of ${steps}: ${STEPS[step]}`,
        count: count && `${formatNumber(count.done)} of ${formatNumber(count.total)} ${unit}`
    };
});
/** After this long without an answer, the page says that it waits for the server. */
const SLOW_ANSWER = 15_000;
const isWaiting = ref(false);
let timer: ReturnType<typeof setTimeout>;
watch(() => study.progress, progress => {
    clearTimeout(timer);
    isWaiting.value = false;
    // Only a step with a count asks the server something
    if (progress?.count) {
        timer = setTimeout(() => {
            isWaiting.value = true;
        }, SLOW_ANSWER);
    }
}, { immediate: true });
onUnmounted(() => clearTimeout(timer));

const heading = useTemplateRef("heading");
const makeReport = async () => {
    if (isRunning.value) {
        return;
    }
    await study.compare();
    await nextTick();
    // The button that had the focus is gone
    if (document.activeElement === document.body) {
        heading.value?.focus({ preventScroll: true });
    }
};
</script>

<style scoped>
.report-start {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 14px 24px;
    padding: 14px 16px;
    font-size: 14px;
    line-height: 20px;
}

.report-start > :is(.v-progress-linear, .ui-callout) {
    grid-column: 1 / -1;
}

.report-start__status {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.report-start__status h3 {
    outline: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--ui-text-strong);
}

.report-start__advice {
    display: flex;
    gap: 8px;
}

.report-start__advice .v-icon {
    color: var(--ui-text-muted);
}

.report-start__advice--success .v-icon {
    color: var(--ui-success-border);
}

.report-start__advice--warning .v-icon {
    color: var(--ui-warning-border);
}

.report-start__count {
    font-size: 13px;
    color: var(--ui-text-muted);
}

@container (max-width: 560px) {
    .report-start {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
