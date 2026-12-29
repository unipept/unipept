<template>
    <study-layout class="choose-comparison">
        <h1 class="ui-title">Choose what to compare</h1>
        <p class="choose-comparison__lead">
            Choose two groups of samples. The report shows who is there, what changes between them, and why.
        </p>

        <ui-callout
            v-if="!study.firstGroup || !study.secondGroup"
            type="info"
            title="A comparison needs two groups"
        >
            <p>
                Put the samples that belong together in one group, such as all healthy people, and the others in a
                second group. Use at least three samples in each group.
            </p>
            <template #actions>
                <v-btn
                    variant="outlined"
                    :to="{ name: 'mpaSingle' }"
                >
                    Go to the samples
                </v-btn>
            </template>
        </ui-callout>

        <template v-else>
            <section
                class="choose-comparison__card"
                aria-label="The two groups"
            >
                <div
                    ref="groups"
                    class="choose-comparison__groups"
                    tabindex="-1"
                >
                    <group-choice
                        v-model="firstId"
                        title="Compare"
                        label="First group"
                        :groups="study.groups"
                        :note="countText(study.firstGroup, study.firstSamples)"
                    />
                    <control-icon-button
                        class="choose-comparison__swap"
                        icon="mdi-swap-horizontal"
                        label="Swap the two groups"
                        @click="study.choose(secondId, firstId)"
                    />
                    <group-choice
                        v-model="secondId"
                        title="With"
                        label="Second group"
                        :groups="study.groups"
                        :note="countText(study.secondGroup, study.secondSamples)"
                        second
                    />
                </div>

                <div
                    v-if="study.config!.filter || study.settingsDiffer"
                    class="choose-comparison__notes"
                >
                    <ui-callout
                        v-if="study.config!.filter"
                        type="warning"
                    >
                        <p>
                            This project filters duplicate peptides. The report then cannot see how much there is of a
                            peptide, and it finds far fewer changes.
                        </p>
                        <template #actions>
                            <v-btn
                                variant="outlined"
                                :disabled="study.status === AnalysisStatus.Running"
                                @click="keepDuplicates"
                            >
                                Keep duplicates
                            </v-btn>
                        </template>
                    </ui-callout>
                    <ui-callout
                        v-if="study.settingsDiffer"
                        type="info"
                    >
                        <p>
                            The samples of this project have different settings. To compare them, the report uses the
                            settings of {{ study.samples[0].name }} for all samples.
                        </p>
                    </ui-callout>
                </div>

                <report-start class="choose-comparison__start" />

                <button
                    type="button"
                    class="choose-comparison__toggle"
                    :aria-expanded="showsSamples"
                    aria-controls="samples"
                    @click="showsSamples = !showsSamples"
                >
                    Leave out samples, or combine them
                    <v-icon
                        :icon="showsSamples ? 'mdi-chevron-up' : 'mdi-chevron-down'"
                        size="20"
                    />
                </button>
                <div
                    v-show="showsSamples"
                    id="samples"
                    class="choose-comparison__samples"
                >
                    <v-checkbox
                        v-model="hasSources"
                        label="Some samples come from the same person or culture"
                        color="var(--ui-link)"
                        density="compact"
                        hide-details
                    />
                    <p v-if="hasSources">
                        Give them the same number. They are added up, because a test may count every person or culture only
                        once. One person before and after a treatment is still two samples.
                    </p>
                    <div class="choose-comparison__columns">
                        <sample-choice
                            v-for="(group, i) of [study.firstGroup, study.secondGroup]"
                            :key="group.id"
                            v-model:left-out="study.leftOut"
                            v-model:sources="study.sources"
                            :group="group"
                            :has-sources="hasSources"
                            :second="i === 1"
                        />
                    </div>
                </div>
            </section>

            <p class="choose-comparison__question">
                Do you already know what you want to ask?
                <router-link
                    class="ui-link"
                    :to="{ name: 'mpaStudyQuestion' }"
                >First ask one question</router-link>.
                Before you see the results, a smaller change is enough to prove it.
            </p>
        </template>
    </study-layout>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, ref, useTemplateRef, watch } from "vue";
import GroupChoice from "@/components/analysis/study/GroupChoice.vue";
import ReportStart from "@/components/analysis/study/ReportStart.vue";
import SampleChoice from "@/components/analysis/study/SampleChoice.vue";
import StudyLayout from "@/components/analysis/study/StudyLayout.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import { plural } from "@/logic/utils/Formatting";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";
import useStudyStore from "@/store/StudyStore";
import type { ComparedSample } from "@/store/StudyStore";

/** The first page of a comparison: the two groups, and the start of the analysis. */

const study = useStudyStore();

/** The two groups are never the same: the one that takes the place of the other gives its own place to it. */
const choose = (first: string, second: string) => first === second
    ? study.choose(secondId.value, firstId.value)
    : study.choose(first, second);
const firstId = computed({
    get: () => study.firstGroup!.id,
    set: id => choose(id, secondId.value)
});
const secondId = computed({
    get: () => study.secondGroup!.id,
    set: id => choose(firstId.value, id)
});

/** For example "3 samples", or "4 of 5 samples, counted as 3" when some come from the same person. */
const countText = ({ analyses }: GroupAnalysisStore, compared: ComparedSample[]) => {
    const taking = d3.sum(compared, ({ members }) => members.length);
    return `${taking < analyses.length ? `${taking} of ` : ""}${plural(analyses.length, "sample", "samples")}`
        + (compared.length < taking ? `, counted as ${compared.length}` : "");
};

const showsSamples = ref(study.leftOut.length > 0 || Object.keys(study.sources).length > 0);
// The report then asks the user to leave them out
watch(() => study.samplesWithoutMatch.length > 0, hasSome => showsSamples.value ||= hasSome, { immediate: true });

const showsSources = ref(false);
/** Whether some samples belong together. Without it, every sample counts. */
const hasSources = computed({
    get: () => showsSources.value || Object.keys(study.sources).length > 0,
    set: value => {
        showsSources.value = value;
        study.sources = {};
    }
});

const groups = useTemplateRef("groups");
const keepDuplicates = () => {
    study.keepDuplicates();
    // The button that has the focus disappears
    groups.value!.focus();
};
</script>

<style scoped>
.choose-comparison__lead {
    margin-top: 8px;
    font-size: 15px;
    line-height: 22px;
}

.choose-comparison__card {
    container-type: inline-size;
    overflow: hidden;
    margin-top: 20px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
}

.choose-comparison > :deep(.ui-callout),
.choose-comparison__notes {
    max-width: 720px;
}

.choose-comparison__groups {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 16px 24px;
    padding: 20px 16px;
    outline: none;
}

/* Beside the two selects, below the height of their titles. */
.choose-comparison__swap {
    margin-top: 28px;
}

.choose-comparison__notes {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 0 16px 16px;
}

.choose-comparison__start {
    border-top: 1px solid var(--ui-border);
    background: var(--ui-surface-hover);
}

.choose-comparison__question {
    margin: 16px 0 0 !important;
    font-size: 14px;
    line-height: 21px;
    color: var(--ui-text-muted);
}

.choose-comparison__toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    padding: 12px 16px;
    border: 0;
    border-top: 1px solid var(--ui-border);
    background: none;
    font: inherit;
    font-size: 14px;
    font-weight: 500;
    text-align: left;
    color: var(--ui-text);
    cursor: pointer;
}

.choose-comparison__toggle:hover {
    background: var(--ui-surface-hover);
}

.choose-comparison__toggle:focus-visible {
    outline: 2px solid var(--ui-action);
    outline-offset: -2px;
}

.choose-comparison__samples {
    font-size: 14px;
}

.choose-comparison__samples > .v-checkbox {
    margin-left: 9px;
}

.choose-comparison__samples > p {
    max-width: 680px;
    margin: 0 16px 0 48px;
    font-size: 13px;
    line-height: 19px;
    color: var(--ui-text-muted);
}

.choose-comparison__samples :deep(.v-label) {
    font-size: 14px;
    color: var(--ui-text);
    opacity: 1;
    overflow-wrap: anywhere;
}

.choose-comparison__columns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 32px;
    padding: 12px 16px 16px;
}

@container (max-width: 560px) {
    .choose-comparison__groups,
    .choose-comparison__columns {
        grid-template-columns: minmax(0, 1fr);
    }

    .choose-comparison__swap {
        justify-self: center;
        margin-top: 0;
        rotate: 90deg;
    }
}
</style>
