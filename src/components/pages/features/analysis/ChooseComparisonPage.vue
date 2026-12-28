<template>
    <study-layout class="choose-comparison">
        <h1 class="ui-title">Choose what to compare</h1>
        <div
            v-if="!project.empty"
            class="choose-comparison__lead"
        >
            {{ project.name }}: {{ plural(study.samples.length, "sample", "samples") }} in
            {{ plural(study.groups.length, "group", "groups") }}.
        </div>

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

        <div
            v-else
            class="choose-comparison__cards"
        >
            <report-card
                id="groups"
                title="1. Groups"
                result="Each group needs at least three samples for a test"
            >
                <div class="choose-comparison__groups">
                    <group-choice
                        v-model:group-id="firstId"
                        v-model:left-out="study.leftOut"
                        label="First group"
                        :groups="study.groups"
                    />
                    <control-icon-button
                        class="choose-comparison__swap"
                        icon="mdi-swap-horizontal"
                        label="Swap the two groups"
                        @click="study.choose(secondId, firstId)"
                    />
                    <group-choice
                        v-model:group-id="secondId"
                        v-model:left-out="study.leftOut"
                        label="Second group"
                        :groups="study.groups"
                        second
                    />
                </div>
                <template #footer>
                    Several measurements of the same person or culture count as one sample. Choose only one of them.
                </template>
            </report-card>

            <report-card
                id="amounts"
                title="2. Amounts"
                :result="study.config!.filter
                    ? 'Every peptide counts once'
                    : 'A peptide counts as often as it was measured'"
            >
                <div
                    ref="amounts"
                    class="choose-comparison__amounts"
                    tabindex="-1"
                >
                    <ui-callout
                        v-if="study.config!.filter"
                        type="warning"
                    >
                        <p>
                            This project filters duplicate peptides. The report then cannot see how much there is
                            of a peptide, and it finds far fewer changes.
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
                    <span v-else>Every line of your list is one measurement of a peptide.</span>
                    <ui-callout
                        v-if="study.settingsDiffer"
                        type="info"
                    >
                        <p>
                            The samples of this project have different settings. To compare them, the report uses
                            the settings of {{ study.samples[0].name }} for all samples.
                        </p>
                    </ui-callout>
                </div>
            </report-card>

            <report-card
                id="own-question"
                title="3. Your own question"
                result="You can skip this"
            >
                <div class="choose-comparison__question">
                    <p>
                        Do you already know what you want to ask? Then ask it before you see the results. For one question,
                        a smaller change is enough.
                    </p>
                    <v-btn
                        class="ui-control choose-comparison__ask"
                        variant="flat"
                        prepend-icon="mdi-message-question-outline"
                        :to="{ name: 'mpaStudyQuestion' }"
                    >
                        First ask one question
                    </v-btn>
                </div>
            </report-card>

            <report-panel title="4. Your report" />
        </div>
    </study-layout>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import GroupChoice from "@/components/analysis/study/GroupChoice.vue";
import ReportPanel from "@/components/analysis/study/ReportPanel.vue";
import StudyLayout from "@/components/analysis/study/StudyLayout.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import { plural } from "@/logic/utils/Formatting";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import useStudyStore from "@/store/StudyStore";

/** The first page of a comparison: the two groups, how the peptides count, and the start of the analysis. */

const project = useProjectAnalysisStore();
const study = useStudyStore();

const firstId = computed({
    get: () => study.firstGroup!.id,
    set: id => study.choose(id, secondId.value)
});
const secondId = computed({
    get: () => study.secondGroup!.id,
    set: id => study.choose(firstId.value, id)
});

const amounts = useTemplateRef("amounts");
const keepDuplicates = () => {
    study.keepDuplicates();
    // The button that has the focus disappears
    amounts.value!.focus();
};
</script>

<style scoped>
.choose-comparison h1 {
    margin-bottom: 8px;
}

.choose-comparison__lead {
    margin-bottom: 24px;
    font-size: 19px;
    line-height: 1.5;
}

.choose-comparison__cards {
    display: flex;
    flex-direction: column;
    gap: 24px;
    container-type: inline-size;
}

.choose-comparison .ui-callout {
    max-width: 720px;
}

.choose-comparison__groups {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 20px 24px;
    padding: 16px;
}

/* Beside the two selects, below the height of their labels. */
.choose-comparison__swap {
    margin-top: 23px;
}

.choose-comparison__amounts {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 16px;
    font-size: 15px;
    outline: none;
}

.choose-comparison__question {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 24px;
    padding: 16px;
}

.choose-comparison__question p {
    flex: 1 1 320px;
    margin: 0 !important;
    font-size: 15px;
    line-height: 23px;
    text-wrap: pretty;
}

.choose-comparison__ask {
    height: var(--ui-control-height);
    border-radius: var(--ui-control-radius);
    color: var(--ui-text);
    letter-spacing: normal;
    text-transform: none;
}

@container (max-width: 560px) {
    .choose-comparison__groups {
        grid-template-columns: minmax(0, 1fr);
    }

    .choose-comparison__swap {
        justify-self: center;
        margin-top: 0;
        rotate: 90deg;
    }
}
</style>
