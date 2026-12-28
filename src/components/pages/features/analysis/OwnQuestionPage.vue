<template>
    <study-page title="Your own question">
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="familyCount === 0">We know too few of the microbes to test anything.</template>
            <template v-else>
                If you ask one thing, a smaller change is enough to prove it.
            </template>
        </template>

        <pathways-missing />
        <template v-if="familyCount > 0">
            <p
                v-if="isLoading"
                role="status"
            >
                Looking up the names…
            </p>
            <template v-else>
                <question-form
                    :families="families"
                    :annotations-of="annotationsOf"
                    :can-ask="canAsk"
                    :is-left-out="isLeftOut"
                />
                <answer-card
                    :answer="answers.find(({ question }) => question === asked.shown)"
                    :groups="[study.firstGroup!.name, study.secondGroup!.name]"
                />
                <asked-questions
                    v-if="answers.length > 0"
                    :answers="answers"
                />
                <question-limits :asked="answers.length" />
            </template>
        </template>

        <template
            v-if="familyCount > 0"
            #sure
        >
            One question is the strongest test we have, but only when you choose it first. If you look for the largest
            change on the other pages and then ask about it, the answer is often yes, although nothing differs.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import { computed } from "vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import AnswerCard from "@/components/analysis/study/question/AnswerCard.vue";
import AskedQuestions from "@/components/analysis/study/question/AskedQuestions.vue";
import QuestionForm from "@/components/analysis/study/question/QuestionForm.vue";
import QuestionLimits from "@/components/analysis/study/question/QuestionLimits.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import useStudyQuestions from "@/composables/study/useStudyQuestions";
import { TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import useStudyQuestionStore from "@/store/StudyQuestionStore";
import useStudyStore from "@/store/StudyStore";

/** One change that the user wants to know about, tested on its own instead of as one of a whole list. */

const study = useStudyStore();
const asked = useStudyQuestionStore();

const { isLoading, families, annotationsOf, canAsk, isLeftOut, answers } = useStudyQuestions();
/** Without a test there is nothing to ask. */
const familyCount = computed(() => study.canTest ? families.value.length : 0);
</script>
