<template>
    <study-page
        title="Which steps change?"
        :facts="facts"
    >
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="togetherText && isReady">{{ togetherText }}</template>
            <template v-else-if="!pathway && !study.lacksPathways">There are too few enzymes to tell anything about a pathway.</template>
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
            :steps="ofPathway"
            :graph="graph!"
            :kind="kind"
            :colors="colorsOf[kind]"
            :name-of="nameOf"
            :microbe-name="taxa.nameOf"
            :family-of="species => taxa.taxonAt(species, NcbiRank.Family)"
            @choose="chooseStep"
        />

        <template
            v-if="pathway && study.canTest"
            #sure
        >
            We test every step within each family, and in all microbes together. With few samples some filled marks are
            wrong, and many real changes are missed. A pathway adds up its steps, so chance matters less for it: it can
            change clearly when none of its steps does. An open mark is a difference of at least 1.5 times that is not
            clear, so it is only a hint. The order of the steps comes from KEGG.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, nextTick, ref, useTemplateRef, type ComponentPublicInstance } from "vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import StepCard from "@/components/analysis/study/steps/StepCard.vue";
import StepsCard from "@/components/analysis/study/steps/StepsCard.vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { taxonColors } from "@/components/analysis/study/taxonColors";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useStudySteps from "@/composables/study/useStudySteps";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { functionName } from "@/logic/processors/study/FunctionNames";
import useStudyStore from "@/store/StudyStore";

/** The steps of one pathway, with how much there is of every enzyme and which of them change. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families } = taxa;

const chosenPathway = ref<string>();
const {
    pathways, kind: defaultKind, pathway, enzymes, graph, hasFailed, load, steps, places, togetherText, mainStep
} = useStudySteps(() => chosenPathway.value);

const names = useFunctionNames(() => [...steps.value, ...places.value.missing].map(({ key }) => key));
const nameOf = (enzyme: string) => functionName(`EC:${enzyme}`, names.definitionOf(`EC:${enzyme}`)?.name);

const isReady = computed(() => graph.value !== undefined && !names.isLoading.value && !taxa.isLoading.value);

const facts = computed((): StudyFact[] => {
    if (!pathway.value) {
        return [];
    }
    const { name, averages, change } = pathway.value;
    const sharesOf = (averages: [number, number]) => averages.map(shareText).join(" → ");
    const clear = steps.value.filter(({ isClear }) => isClear).length;
    return [
        { title: name, value: sharesOf(averages), isMore: change?.isClear ? change.change > 0 : undefined },
        ...steps.value.length > 0 && study.canTest ? [{ title: "Steps that change", value: `${clear} of ${steps.value.length}` }] : [],
        ...isReady.value && mainStep.value
            ? [{ title: "Largest part of it", value: nameOf(mainStep.value.number), note: sharesOf(mainStep.value.averages) }]
            : []
    ];
});

const chosenKind = ref<MicrobeKind>();
const kind = computed({ get: () => chosenKind.value ?? defaultKind.value, set: value => chosenKind.value = value });
const colorsOf = computed(() => ({ species: taxonColors(species.value), family: taxonColors(families.value) }));

/** The steps in the picture and those without a place in it. The largest one comes first. */
const ofPathway = computed(() => d3.sort([...steps.value, ...places.value.missing], ({ amount }) => -amount));
/** The number of an enzyme. */
const choice = ref<string>();
/** The step that the user chose, or else the largest one that changes clearly, which is always in the picture. */
const chosen = computed(() => ofPathway.value.find(({ number }) => number === choice.value)
    ?? ofPathway.value.find(({ isClear }) => isClear)
    ?? ofPathway.value[0]);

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
