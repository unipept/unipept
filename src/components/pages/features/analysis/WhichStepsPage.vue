<template>
    <study-page title="Which steps change?">
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="pathway">
                {{ pathway.name }}: {{ shareText(pathway.averages[0]) }} → {{ shareText(pathway.averages[1]) }} of the
                protein of all microbes,
                <template v-if="pathway.change?.isClear">
                    <change-mark :more="pathway.change.change > 0" />{{ " " }}
                    <strong>clearly {{ pathway.change.change > 0 ? "more" : "less" }}</strong>.
                </template>
                <template v-else>not clearly different.</template>
                <template v-if="steps.length > 0">{{ " " }}{{ stepsText }}</template>
            </template>
            <template v-else-if="!study.lacksPathways">There are too few enzymes to tell anything about a pathway.</template>
        </template>

        <pathways-missing />
        <steps-card
            v-if="pathway && !taxa.isLoading.value"
            v-model:kind="kind"
            :chosen="chosen?.number"
            :pathways="pathways"
            :pathway="pathway"
            :graph="isReady ? graph : undefined"
            :has-failed="hasFailed"
            :enzymes="enzymes"
            :steps="steps"
            :missing="places.missing"
            :can-draw="places.isEnough && steps.length > 0"
            :species="species"
            :families="families"
            :colors-of="colorsOf"
            :name-of="nameOf"
            :family-name="taxa.nameOf"
            @update:chosen="chooseStep"
            @update:pathway="choosePathway"
            @retry="load"
        />

        <step-card
            v-if="isReady && chosen"
            ref="step"
            :enzyme="chosen"
            :name="nameOf(chosen.number)"
            :graph="graph!"
            :kind="kind"
            :colors="colorsOf[kind]"
            :microbe-name="taxa.nameOf"
            :family-name="taxa.nameOf"
        />

        <template
            v-if="pathway"
            #sure
        >
            A mark is a test within one family. With three samples in each group some marks are wrong, and many real changes
            are missed. So it is a good lead, not a proof. For the chosen step, we also test all microbes together. The
            order of the steps comes from KEGG.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, nextTick, ref, useTemplateRef, type ComponentPublicInstance } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import StepCard from "@/components/analysis/study/steps/StepCard.vue";
import StepsCard from "@/components/analysis/study/steps/StepsCard.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { taxonColors } from "@/components/analysis/study/taxonColors";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useStudySteps from "@/composables/study/useStudySteps";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import { shareText, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { functionName } from "@/logic/processors/study/FunctionNames";
import useStudyStore from "@/store/StudyStore";

/** The steps of one pathway, with how much there is of every enzyme and which of them change. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families } = taxa;

const chosenPathway = ref<string>();
const {
    pathways, kind: defaultKind, pathway, enzymes, graph, hasFailed, load, steps, places, stepsText
} = useStudySteps(() => chosenPathway.value);

const names = useFunctionNames(() => [...steps.value, ...places.value.missing].map(({ key }) => key));
const nameOf = (enzyme: string) => functionName(`EC:${enzyme}`, names.definitionOf(`EC:${enzyme}`)?.name);

const isReady = computed(() => graph.value !== undefined && !names.isLoading.value && !taxa.isLoading.value);

const chosenKind = ref<MicrobeKind>();
const kind = computed({ get: () => chosenKind.value ?? defaultKind.value, set: value => chosenKind.value = value });
const colorsOf = computed(() => ({ species: taxonColors(species.value), family: taxonColors(families.value) }));

/** The number of an enzyme. */
const choice = ref<string>();
/** The step that the user chose, or else the largest one that changes clearly, which is always in the picture. */
const chosen = computed(() => {
    const own = [...steps.value, ...places.value.missing];
    return own.find(({ number }) => number === choice.value)
        ?? d3.sort(own, ({ isClear }) => !isClear, ({ amount }) => -amount)[0];
});

const chosenCard = useTemplateRef<ComponentPublicInstance>("step");
const chooseStep = async (number?: string) => {
    choice.value = number;
    await nextTick();
    // It is below the picture, which can be higher than the screen
    chosenCard.value?.$el.scrollIntoView({ block: "nearest", behavior: "smooth" });
};

const choosePathway = (key: string) => {
    chosenPathway.value = key;
    choice.value = undefined;
};
</script>

<style scoped>
.study-page__answer .change-mark {
    vertical-align: baseline;
}
</style>
