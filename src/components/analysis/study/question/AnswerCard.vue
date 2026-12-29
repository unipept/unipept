<template>
    <section
        class="answer-card"
        aria-label="The answer"
        aria-live="polite"
    >
        <p v-if="!answer">Your answer appears here.</p>
        <template v-else>
            <div>
                <p>Does {{ answer.topic }} differ?</p>
                <h2>
                    <change-mark
                        v-if="answer.isProven"
                        :more="answer.change.change > 0"
                    />
                    {{ answer.isProven ? yesText(answer.shares.averages, groups) : "We cannot say" }}
                </h2>
            </div>
            <p>{{ chance }} {{ comparedWithList }}</p>
            <div class="answer-card__amount">
                <p>
                    <strong>{{ answer.shares.averages.map(shareText).join(" → ") }}</strong>
                    {{ timesText(...answer.shares.averages, groups) }}
                    <span>({{ whole }}, {{ plural(answer.shares.peptides, "peptide", "peptides") }})</span>
                </p>
                <card-legend groups />
                <share-strip
                    :first="answer.shares.first"
                    :second="answer.shares.second"
                />
            </div>
            <p v-if="answer.question.kind !== 'family'">
                The test looks at the typical peptide, so that one large peptide cannot decide alone. The typical peptide
                is {{ sizeText(answer.change.change) }}.
            </p>
            <p v-if="isOpposite(answer.change.change, answer.shares.averages)">
                The average and the typical value do not point in the same direction. Look at the samples above.
            </p>
            <p v-else-if="isRare && !answer.isProven">
                The average shows less than half of this change, and that is too little for a yes. Look at the samples above.
            </p>
        </template>
    </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import type { StudyAnswer } from "@/composables/study/useStudyQuestions";
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import { chanceText, isOpposite, shareText, sizeText, timesText, yesText } from "@/logic/processors/study/ChangeWords";
import { questionLimit } from "@/logic/processors/study/StudyQuestion";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyQuestionStore from "@/store/StudyQuestionStore";

/** The answer to one question, with how it would do as one of a whole list. */
const props = defineProps<{
    /** Not there when nothing is asked yet. */
    answer?: StudyAnswer;
    /** The names of both groups. */
    groups: [string, string];
}>();

const asked = useStudyQuestionStore();

const whole = computed(() =>
    props.answer!.question.kind === "family" ? "of all microbes" : "of all protein of the family");

const limit = computed(() => questionLimit(asked.questions.length));
/** Whether chance alone gives this so rarely that the answer can be yes. */
const isRare = computed(() => props.answer!.change.pValue <= limit.value);
const chance = computed(() => chanceText(props.answer!.change.pValue)
        + (isRare.value ? "" : ` For a yes, we ask for at most 1 of ${Math.round(1 / limit.value)} studies `
            + `(p\u00a0=\u00a0${Number(limit.value.toPrecision(3))}).`));

const KINDS = { EC: "enzymes in the families", KEGG: "pathways in the families", family: "families" };
const comparedWithList = computed(() => {
    const { isProven, change, tests, question: { kind } } = props.answer!;
    if (!isProven || tests < 2) {
        return "";
    }
    if (change.isClear) {
        return "It also stands out if we test everything at once.";
    }
    return change.correctedPValue <= ERROR_RATE
        ? "On the other pages it is not a clear change, because the typical one is less than 1.5 times more or less."
        : `If we test all ${formatNumber(tests)} ${KINDS[kind]} at once, this change does not stand out. As one question, `
            + "it does.";
});
</script>

<style scoped>
.answer-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 18px 20px 20px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
}

.answer-card p {
    max-width: 78ch;
    margin: 0 !important;
    font-size: 15px;
    line-height: 23px;
    text-wrap: pretty;
}

.answer-card h2 {
    display: flex;
    align-items: baseline;
    gap: 10px;
    font-size: 24px;
    font-weight: 600;
    line-height: 32px;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.answer-card h2 .change-mark {
    width: 18px;
    height: 18px;
}

.answer-card__amount {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.answer-card__amount strong {
    font-size: 18px;
    font-weight: 600;
    color: var(--ui-text-strong);
}

.answer-card__amount p > span {
    font-size: 14px;
    color: var(--ui-text-muted);
}

.answer-card .card-legend {
    padding: 0;
}
</style>
