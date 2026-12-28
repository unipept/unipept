<template>
    <report-card
        id="your-report"
        :title="title"
        class="report-panel"
        aria-labelledby="your-report"
    >
        <div class="report-panel__body">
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

            <ui-callout
                :type="advice.type"
                aria-live="polite"
            >
                <p>{{ advice.text }}</p>
            </ui-callout>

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
            <div
                class="report-panel__result"
                aria-live="polite"
            >
                <template v-if="isRunning">
                    <span>{{ running.text }}</span>
                    <!-- Not read out: it changes too often, and the bar has the same value -->
                    <span
                        v-if="running.count"
                        class="report-panel__hint"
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
                        {{ plural(study.study!.species.size, "species", "species") }} and
                        {{ plural(study.study!.families.size, "family", "families") }}
                    </span>
                    <table v-if="clearChanges.length > 0">
                        <caption>Clear changes</caption>
                        <tbody>
                            <tr
                                v-for="[name, count] of clearChanges"
                                :key="name"
                            >
                                <th scope="row">{{ name }}</th>
                                <td>{{ formatNumber(count) }}</td>
                            </tr>
                        </tbody>
                    </table>
                    <span
                        v-if="clearChanges.length > 0"
                        class="report-panel__hint"
                    >
                        Clear: at least 1.5 times more or less, and unlikely to be chance. Enzymes, GO terms, InterPro
                        entries and pathways are compared with the family that has them.
                    </span>
                </template>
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
        </div>
    </report-card>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import type { AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import type { StudyStep } from "@/logic/processors/study/StudyAnalysis";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useStudyStore from "@/store/StudyStore";

/** The two chosen groups, what can be said about them, and the button that starts the analysis. */
const { title = "Your report" } = defineProps<{
    title?: string;
}>();

const study = useStudyStore();

const sides = computed(() => [
    { name: study.firstGroup?.name, samples: study.firstSamples.length, second: false },
    { name: study.secondGroup?.name, samples: study.secondSamples.length, second: true }
]);

const advice = computed((): { type: "success" | "info" | "warning", text: string } => {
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
        const fewest = Math.min(...sides.value.map(({ samples }) => samples));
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
const clearChanges = computed((): [string, number][] => {
    if (!study.comparison) {
        return [];
    }
    const { species, families, annotations } = study.comparison;
    const clear = (changes: { isClear: boolean }[]) => changes.filter(({ isClear }) => isClear).length;
    // An annotation that changes in several families counts once
    const clearAnnotations = (changes: AnnotationChange[]) =>
        new Set(changes.filter(({ isClear }) => isClear).map(({ annotation }) => annotation)).size;
    return [
        ["Species", clear(species)],
        ["Families", clear(families)],
        ["Enzymes", clearAnnotations(annotations.EC)],
        ["GO terms", clearAnnotations(annotations.GO)],
        ["InterPro entries", clearAnnotations(annotations.IPR)],
        ["Pathways", clearAnnotations(annotations.KEGG)]
    ];
});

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
.report-panel__body {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 14px;
    padding: 16px;
    font-size: 14px;
}

.report-panel__body > .v-progress-linear {
    max-width: 480px;
}

.report-panel__groups {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 40px;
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

.report-panel :deep(.ui-callout) {
    font-size: 14px;
}

.report-panel__result {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

/* A region that is not displayed is not read out when its text comes, so it only gives up its gap. */
.report-panel__result:empty {
    margin-top: -14px;
}

.report-panel__result h3 {
    outline: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--ui-text-strong);
}

.report-panel__result table {
    border-collapse: collapse;
}

.report-panel__result caption {
    padding-bottom: 4px;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    color: var(--ui-text-muted);
}

.report-panel__result :is(th, td) {
    padding: 5px 0;
    border-top: 1px solid var(--ui-border);
    font-size: 14px !important;
    font-weight: 400;
    text-align: left;
}

.report-panel__result td {
    font-weight: 600;
    text-align: right;
    color: var(--ui-text-strong);
}

.report-panel__hint {
    font-size: 13px;
    color: var(--ui-text-muted);
}
</style>
