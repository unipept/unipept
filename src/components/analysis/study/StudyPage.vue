<template>
    <study-layout class="study-page">
        <div
            v-if="study.firstGroup && study.secondGroup && study.isReady"
            class="study-page__context"
        >
            <div class="study-page__groups">
                <span>{{ project.name }}:</span>
                <template
                    v-for="{ name, samples, second } of sides"
                    :key="String(second)"
                >
                    <span v-if="second">compared with</span>
                    <span class="study-page__group">
                        <group-mark :second="second" />
                        <strong>{{ name }}</strong>
                        {{ plural(samples, "sample", "samples") }}
                    </span>
                </template>
            </div>
            <v-btn
                class="ui-control study-page__change"
                variant="flat"
                prepend-icon="mdi-swap-horizontal"
                :to="{ name: 'mpaStudy' }"
            >
                Change the groups
            </v-btn>
        </div>

        <h1
            ref="heading"
            class="ui-title"
            tabindex="-1"
        >
            {{ title }}
        </h1>

        <template v-if="study.isReady">
            <p
                v-if="$slots.answer"
                class="study-page__answer"
            >
                <slot name="answer" />
            </p>
            <study-facts
                v-if="facts.length > 0"
                class="study-page__facts"
                :facts="facts"
            />

            <div class="study-page__cards">
                <slot />
            </div>

            <div
                v-if="$slots.sure"
                class="study-page__sure"
            >
                <v-icon
                    icon="mdi-shield-check-outline"
                    size="22"
                    aria-hidden="true"
                />
                <div>
                    <h2 id="how-sure">{{ sureTitle }}</h2>
                    <p><slot name="sure" /></p>
                </div>
            </div>
        </template>

        <template v-else-if="study.firstGroup && study.secondGroup">
            <p class="study-page__answer">Make the report to see the answer.</p>
            <report-panel class="study-page__report" />
            <v-btn
                class="ui-control study-page__change"
                variant="flat"
                prepend-icon="mdi-swap-horizontal"
                :to="{ name: 'mpaStudy' }"
            >
                Change the groups
            </v-btn>
        </template>
        <template v-else>
            <p class="study-page__answer">This page compares two groups of samples.</p>
            <v-btn
                class="ui-control study-page__change mt-4"
                variant="flat"
                :to="{ name: 'mpaStudy' }"
            >
                Choose what to compare
            </v-btn>
        </template>
    </study-layout>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ReportPanel from "@/components/analysis/study/ReportPanel.vue";
import StudyFacts from "@/components/analysis/study/StudyFacts.vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyLayout from "@/components/analysis/study/StudyLayout.vue";
import { plural } from "@/logic/utils/Formatting";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import useStudyStore from "@/store/StudyStore";

/**
 * A page that answers one question about the two chosen groups: which groups these are, the question with the main results,
 * the cards, and how sure the answer is. Without a report, it shows the card that makes one, and none of the slots.
 */
const { sureTitle = "How sure is this?", facts = [] } = defineProps<{
    title: string;
    /** The main results. The answer slot is for what needs a sentence. */
    facts?: StudyFact[];
    /** The question that the last block of the page answers. */
    sureTitle?: string;
}>();

const project = useProjectAnalysisStore();
const study = useStudyStore();

const sides = computed(() => [
    { name: study.firstGroup?.name, samples: study.firstSamples.length, second: false },
    { name: study.secondGroup?.name, samples: study.secondSamples.length, second: true }
]);

const heading = useTemplateRef("heading");
watch(() => study.isReady, async isReady => {
    await nextTick();
    // The button that made the report is gone
    if (isReady && document.activeElement === document.body) {
        heading.value?.focus({ preventScroll: true });
    }
});
</script>

<style scoped>
.study-page__context {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
    min-height: 56px;
    margin-bottom: 24px;
    padding: 8px 8px 8px 16px;
    border-radius: 8px;
    background: var(--ui-surface-hover);
    font-size: 15px;
    line-height: 22px;
    color: var(--ui-text-muted);
}

.study-page__groups {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
    min-width: 0;
}

.study-page__group {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
}

.study-page__group strong {
    font-weight: 600;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.study-page__change {
    height: var(--ui-control-height);
    border-radius: var(--ui-control-radius);
    color: var(--ui-text);
    letter-spacing: normal;
    text-transform: none;
}

.study-page .ui-title {
    outline: none;
}

.study-page__answer {
    max-width: 90ch;
    margin: 8px 0 0 !important;
    font-size: 15px;
    line-height: 22px;
    text-wrap: pretty;
}

/* A page can have an answer slot that says nothing for these groups. */
.study-page__answer:empty {
    display: none;
}

.study-page__facts {
    margin-top: 14px;
}

.study-page__cards {
    margin-top: 20px;
    display: flex;
    flex-direction: column;
    gap: 24px;
}

.study-page__report {
    margin: 20px 0 16px;
}

.study-page__sure {
    display: flex;
    gap: 12px;
    margin-top: 24px;
    padding: 12px 16px;
    border-radius: 8px;
    background: var(--ui-surface-hover);
}

.study-page__sure > .v-icon {
    flex: none;
    color: var(--ui-text-muted);
}

.study-page__sure p {
    max-width: 110ch;
    margin: 0 !important;
    font-size: 14px;
    line-height: 21px;
    text-wrap: pretty;
}

.study-page__sure h2 {
    font-size: 14px;
    font-weight: 600;
    line-height: 21px;
    color: var(--ui-text-strong);
    scroll-margin-top: calc(var(--v-layout-top, 0px) + var(--ui-bar-height, 0px) + 24px);
}
</style>
