<template>
    <report-card
        id="stricter"
        title="Limits"
        result="So rare must a difference be by chance, before we say yes. Every question makes it stricter"
    >
        <dl class="question-limits">
            <div
                v-for="{ text, limit, isNow } of limits"
                :key="text"
                :class="{ 'question-limits__now': isNow }"
            >
                <dt>{{ text }}<span v-if="isNow">{{ " " }}(you now)</span></dt>
                <dd>1 in {{ formatNumber(Math.round(1 / limit)) }} studies</dd>
            </div>
        </dl>
    </report-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import { listLimit, questionLimit } from "@/logic/processors/study/StudyQuestion";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** What another question costs. */
const props = defineProps<{
    /** The number of questions that the user asked. */
    asked: number;
}>();

const study = useStudyStore();

const limits = computed(() => {
    const ofQuestions = [...new Set([1, 2, 3, Math.max(1, props.asked)])].map(questions => ({
        text: plural(questions, "question", "questions"), limit: questionLimit(questions), isNow: questions === props.asked
    }));
    const enzymes = study.comparison!.annotations.EC;
    return enzymes.length > 1
        ? [...ofQuestions, {
            text: `all ${formatNumber(enzymes.length)} enzymes in the families at once`, limit: listLimit(enzymes), isNow: false
        }]
        : ofQuestions;
});
</script>

<style scoped>
.question-limits {
    max-width: 480px;
    margin: 0;
    padding: 8px 16px 12px;
    font-size: 14px;
    line-height: 20px;
}

.question-limits > div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    color: var(--ui-text-strong);
}

.question-limits > div + div {
    border-top: 1px solid var(--ui-border);
}

.question-limits dd {
    flex: none;
}

.question-limits > .question-limits__now {
    font-weight: 600;
}

.question-limits dt span {
    font-weight: 400;
    color: var(--ui-text-muted);
}
</style>
