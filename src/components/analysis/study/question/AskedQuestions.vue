<template>
    <report-card
        id="your-questions"
        title="Your questions"
        result="Choose one to see its answer again"
        aria-labelledby="your-questions"
    >
        <template #actions>
            <button
                key="clear"
                type="button"
                class="ui-link asked-questions__clear"
                @click="asked.clear"
            >
                Clear my questions
            </button>
        </template>

        <ul class="asked-questions">
            <li
                v-for="{ question, topic, isProven, change } of answers"
                :key="[question.kind, question.family, question.annotation].join()"
            >
                <button
                    type="button"
                    :class="{ 'asked-questions__shown': question === asked.shown }"
                    :aria-pressed="question === asked.shown"
                    @click="asked.ask(question)"
                >
                    {{ topic }}
                    <strong>
                        <change-mark
                            v-if="isProven"
                            :more="change.change > 0"
                        />
                        {{ !isProven ? "we cannot say" : change.change > 0 ? "more" : "less" }}
                    </strong>
                </button>
            </li>
        </ul>

        <template #footer>
            Do not clear them to get a yes: a question that you cleared was a chance to be wrong too.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { StudyAnswer } from "@/composables/study/useStudyQuestions";
import useStudyQuestionStore from "@/store/StudyQuestionStore";

/** All questions of the user, each with a short answer. */
defineProps<{
    answers: StudyAnswer[];
}>();

const asked = useStudyQuestionStore();
</script>

<style scoped>
.asked-questions {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 12px 16px 16px !important;
    list-style: none;
}

.asked-questions__clear {
    font-size: 14px;
}

.asked-questions li button {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2px 24px;
    width: 100%;
    padding: 8px 12px;
    border: 1px solid var(--ui-border);
    border-radius: 6px;
    background: var(--ui-surface);
    font-size: 14px;
    line-height: 20px;
    text-align: left;
    overflow-wrap: anywhere;
    cursor: pointer;
}

.asked-questions li button:hover {
    background: var(--ui-surface-hover);
}

.asked-questions li button:focus-visible {
    outline: 2px solid var(--ui-action);
    outline-offset: 1px;
}

.asked-questions li .asked-questions__shown {
    background: var(--ui-selected);
}

.asked-questions strong {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    color: var(--ui-text-strong);
}
</style>
