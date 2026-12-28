<template>
    <div class="asked-questions-column">
        <section
            class="asked-questions"
            aria-labelledby="your-questions"
        >
            <h2 id="your-questions">Your questions</h2>
            <p v-if="answers.length === 0">None yet.</p>
            <template v-else>
                <ul>
                    <li
                        v-for="{ question, topic, isProven, change } of answers"
                        :key="topic"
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
                <button
                    type="button"
                    class="ui-link"
                    @click="asked.clear"
                >
                    Clear my questions
                </button>
            </template>
        </section>

        <section
            class="asked-questions"
            aria-labelledby="stricter"
        >
            <h2 id="stricter">Every question makes it stricter</h2>
            <p>So rare must a difference be by chance, before we say yes:</p>
            <dl>
                <div
                    v-for="{ text, limit, isNow } of limits"
                    :key="text"
                    :class="{ 'asked-questions__now': isNow }"
                >
                    <dt>{{ text }}<span v-if="isNow">{{ " " }}(you now)</span></dt>
                    <dd>1 in {{ formatNumber(Math.round(1 / limit)) }} studies</dd>
                </div>
            </dl>
        </section>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import type { StudyAnswer } from "@/composables/study/useStudyQuestions";
import { listLimit, questionLimit } from "@/logic/processors/study/StudyQuestion";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyQuestionStore from "@/store/StudyQuestionStore";
import useStudyStore from "@/store/StudyStore";

/** All questions of the user with a short answer, and what another question costs. */
const props = defineProps<{
    answers: StudyAnswer[];
}>();

const study = useStudyStore();
const asked = useStudyQuestionStore();

const limits = computed(() => {
    const now = props.answers.length;
    const ofQuestions = [...new Set([1, 2, 3, Math.max(1, now)])].map(questions => ({
        text: plural(questions, "question", "questions"), limit: questionLimit(questions), isNow: questions === now
    }));
    const enzymes = study.comparison!.annotations.EC;
    return enzymes.length > 1
        ? [...ofQuestions, {
            text: `all ${formatNumber(enzymes.length)} enzymes at once`, limit: listLimit(enzymes), isNow: false
        }]
        : ofQuestions;
});
</script>

<style scoped>
.asked-questions-column {
    display: flex;
    flex-direction: column;
    gap: 20px;
}

.asked-questions {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 14px 16px 16px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
    font-size: 14px;
    line-height: 20px;
}

.asked-questions h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
}

.asked-questions p {
    margin: 0 !important;
    font-size: 14px;
    line-height: 21px;
    color: var(--ui-text-muted);
}

.asked-questions ul,
.asked-questions dl {
    align-self: stretch;
    margin: 0;
    padding: 0 !important;
    list-style: none;
}

.asked-questions ul {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.asked-questions li button {
    width: 100%;
    padding: 8px 10px;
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

.asked-questions dl > div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    border-top: 1px solid var(--ui-border);
    color: var(--ui-text-strong);
}

.asked-questions dd {
    flex: none;
}

.asked-questions dl > .asked-questions__now {
    font-weight: 600;
}

.asked-questions dt span {
    font-weight: 400;
    color: var(--ui-text-muted);
}
</style>
