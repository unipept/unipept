<template>
    <report-card
        id="ask"
        title="Ask a question"
        result="Choose it before you look at the other pages"
    >
        <form
            class="question-form"
            @submit.prevent="ask"
        >
            <div class="question-form__field">
                <span aria-hidden="true">Family</span>
                <control-select
                    v-model="family"
                    :items="families"
                    searchable
                    aria-label="Family"
                />
            </div>
            <div class="question-form__field question-form__field--wide">
                <span aria-hidden="true">What do you want to know?</span>
                <control-select
                    v-model="kind"
                    :items="kinds"
                    aria-label="What do you want to know?"
                />
            </div>
            <div
                v-if="annotation"
                class="question-form__field question-form__field--row"
            >
                <span aria-hidden="true">{{ annotationLabel }}</span>
                <control-select
                    v-model="annotation"
                    :items="annotations"
                    searchable
                    :aria-label="annotationLabel"
                />
            </div>
            <v-btn
                type="submit"
                class="ui-submit"
                color="secondary"
                variant="flat"
            >
                Ask this question
            </v-btn>
            <p v-if="isLeftOut(family)">
                This family changes more than 5 times itself. So we do not compare its enzymes and pathways.
            </p>
        </form>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { QuestionKind } from "@/logic/processors/study/StudyQuestion";
import useStudyQuestionStore from "@/store/StudyQuestionStore";

interface Choice<T> { value: T, title: string }

/** The question of the user. What cannot be tested for the chosen family cannot be chosen. */
const props = defineProps<{
    /** At least one. */
    families: Choice<NcbiId>[];
    /** The enzymes or pathways of a family. */
    annotationsOf: (kind: QuestionKind, family: NcbiId) => Choice<string>[];
    canAsk: (kind: QuestionKind, family: NcbiId) => boolean;
    /** Whether a family changes too much itself to ask about its enzymes and pathways. */
    isLeftOut: (family: NcbiId) => boolean;
}>();

const asked = useStudyQuestionStore();

const KINDS: Choice<QuestionKind>[] = [
    { value: "EC", title: "Does it make more or less of an enzyme?" },
    { value: "KEGG", title: "Does it use a pathway more or less?" },
    { value: "family", title: "Is the family more or less common?" }
];

const chosen = ref<{ family?: NcbiId, kind: QuestionKind, annotation?: string }>({ ...asked.shown, kind: asked.shown?.kind ?? "EC" });

const family = computed({
    get: () => props.families.find(({ value }) => value === chosen.value.family)?.value ?? props.families[0].value,
    set: value => chosen.value.family = value
});
const kinds = computed(() => KINDS.map(choice => ({ ...choice, disabled: !props.canAsk(choice.value, family.value) })));
/** What the user chose, or the first one that this family has. */
const kind = computed({
    get: () => {
        const possible = kinds.value.filter(({ disabled }) => !disabled).map(({ value }) => value);
        return possible.includes(chosen.value.kind) ? chosen.value.kind : possible[0];
    },
    set: value => chosen.value.kind = value
});
const annotations = computed(() => props.annotationsOf(kind.value, family.value));
const annotation = computed({
    get: () => (annotations.value.find(({ value }) => value === chosen.value.annotation) ?? annotations.value[0])?.value,
    set: value => chosen.value.annotation = value
});
const annotationLabel = computed(() => kind.value === "EC" ? "Which enzyme?" : "Which pathway?");

const ask = () => asked.ask({ kind: kind.value, family: family.value, annotation: annotation.value });
</script>

<style scoped>
.question-form {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 14px 16px;
    padding: 16px;
}

.question-form__field {
    display: flex;
    flex: 0 1 220px;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
}

.question-form__field--wide {
    flex-basis: 310px;
}

.question-form__field--row {
    flex-basis: 340px;
}

.question-form__field > span {
    font-size: 13px;
    font-weight: 600;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.question-form > p {
    flex-basis: 100%;
    margin: 0;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}
</style>
