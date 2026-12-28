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

        <template v-else>
            <report-card
                id="groups"
                title="Groups"
                result="Each needs at least three samples for a test"
                aria-labelledby="groups"
                class="choose-comparison__card"
            >
                <div
                    ref="groups"
                    class="choose-comparison__groups"
                    tabindex="-1"
                >
                    <group-choice
                        v-model:group-id="firstId"
                        v-model:left-out="study.leftOut"
                        v-model:sources="study.sources"
                        label="First group"
                        :has-sources="hasSources"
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
                        v-model:sources="study.sources"
                        label="Second group"
                        :has-sources="hasSources"
                        :groups="study.groups"
                        second
                    />
                </div>

                <div class="choose-comparison__sources">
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
            </report-card>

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
import { computed, ref, useTemplateRef } from "vue";
import GroupChoice from "@/components/analysis/study/GroupChoice.vue";
import ReportStart from "@/components/analysis/study/ReportStart.vue";
import StudyLayout from "@/components/analysis/study/StudyLayout.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import { plural } from "@/logic/utils/Formatting";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import useStudyStore from "@/store/StudyStore";

/** The first page of a comparison: the two groups, and the start of the analysis. */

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
    margin-top: 20px;
}

.choose-comparison > :deep(.ui-callout),
.choose-comparison__notes {
    max-width: 720px;
}

.choose-comparison__groups {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 16px 24px;
    padding: 16px;
    outline: none;
}

/* Beside the two selects, below the height of their labels. */
.choose-comparison__swap {
    margin-top: 23px;
}

.choose-comparison__sources {
    padding: 0 16px 16px 9px;
}

.choose-comparison__sources p {
    max-width: 680px;
    margin: 0 0 0 39px;
    font-size: 13px;
    line-height: 19px;
    color: var(--ui-text-muted);
}

.choose-comparison__sources :deep(.v-label) {
    font-size: 14px;
    color: var(--ui-text);
    opacity: 1;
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
