<template>
    <study-page
        :title="title"
        sure-title="What does “clear” mean?"
    >
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="!taxa.isLoading.value">
                <strong v-if="tested > 0">{{ pathwaysText }}</strong>
                <template v-if="largest">{{ " " }}<taxon-gain :taxon="largest" shares /> of all microbes.</template>
                <template v-else>{{ " " }}No {{ species.length > 0 ? "species" : "family" }} changes clearly.</template>
            </template>
        </template>

        <pathways-missing />
        <div class="overview-page__cards">
            <overview-card
                title="Who is there?"
                icon="mdi-bacteria-outline"
                page="mpaStudyWho"
            >
                <template #answer>
                    <template v-if="!taxa.isLoading.value">
                        {{ taxa.countText.value }}
                        <template v-if="growth">{{ " " }}<taxon-gain :taxon="growth" />{{ loss ? ", " : "." }}</template>
                        <template v-if="loss"><taxon-gain :taxon="loss" />.</template>
                    </template>
                </template>
                <group-species
                    v-if="species.length > 0 && !taxa.isLoading.value"
                    :species="species"
                />
            </overview-card>
            <overview-card
                title="How alike are the samples?"
                icon="mdi-chart-scatter-plot"
                page="mpaStudyAlike"
            >
                <template #answer>
                    <template v-if="!study.canTest">{{ SMALL_GROUPS }}</template>
                    <template v-else-if="!pairs">We know too few of the microbes.</template>
                    <template v-else>
                        Samples of different groups differ {{ percentText(pairs.different.middle) }}, samples of the same
                        group {{ percentText(pairs.same.middle) }}. That
                        {{ pairs.isClear ? "is more than chance" : "can be chance" }}.
                    </template>
                </template>
                <pair-lanes
                    v-if="pairs"
                    :pairs="pairs"
                    small
                />
            </overview-card>
            <overview-card
                title="What changed?"
                icon="mdi-swap-vertical"
                page="mpaStudyChanged"
            >
                <template #answer>
                    {{ !study.canTest ? SMALL_GROUPS : proteins.length > 0 ? changesText(proteins) : "No clear changes." }}
                </template>
                <family-bars
                    v-if="changedFamilies.length > 0"
                    :families="changedFamilies"
                />
            </overview-card>
            <overview-card
                title="Why did it change?"
                icon="mdi-help-circle-outline"
                page="mpaStudyWhy"
            >
                <template #answer>
                    {{ reasonsText }}
                </template>
                <reason-counts
                    v-if="reasons.length > 0"
                    :reasons="reasons"
                />
            </overview-card>
            <overview-card
                title="Who does what?"
                icon="mdi-dots-grid"
                page="mpaStudyMakers"
            >
                <template #answer>
                    <template v-if="reasons.length === 0">{{ reasonsText }}</template>
                    <makers-answer
                        v-else-if="!taxa.isLoading.value"
                        v-bind="makers.main.value"
                        :kind="makers.kind.value"
                        :name-of="taxa.nameOf"
                    />
                </template>
                <pathway-makers
                    v-if="reasons.length > 0 && !taxa.isLoading.value"
                    :pathways="makers.clear.value"
                    :kind="makers.kind.value"
                    :microbes="makers.kind.value === 'species' ? species : families"
                />
            </overview-card>
            <overview-card
                title="Which steps change?"
                icon="mdi-transit-connection-variant"
                page="mpaStudySteps"
            >
                <template #answer>
                    <template v-if="!study.canTest">{{ SMALL_GROUPS }}</template>
                    <template v-else-if="study.lacksPathways || steps.hasFailed.value">The steps could not be loaded.</template>
                    <template v-else-if="!steps.pathway.value">There are too few enzymes.</template>
                    <template v-else-if="steps.graph.value">
                        {{ steps.pathway.value.name }}{{ steps.steps.value.length > 0 ? `: ${steps.stepsText.value}` : "." }}
                    </template>
                </template>
                <small-pathway
                    v-if="stepsDrawing && !taxa.isLoading.value"
                    :drawing="stepsDrawing"
                    :enzymes="steps.enzymes.value"
                    :kind="steps.kind.value"
                    :colors="taxonColors(steps.kind.value === 'species' ? species : families)"
                />
            </overview-card>
        </div>
        <question-invitation v-if="study.canTest" />
        <p class="overview-page__matches">{{ matchesText }}</p>

        <template #sure>
            At least 1.5 times more or less, and too rare to be chance. Every page first says how large a change is. Open
            the details to see how rare it is.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import PairLanes from "@/components/analysis/study/alike/PairLanes.vue";
import FamilyBars from "@/components/analysis/study/changed/FamilyBars.vue";
import MakersAnswer from "@/components/analysis/study/makers/MakersAnswer.vue";
import GroupSpecies from "@/components/analysis/study/overview/GroupSpecies.vue";
import OverviewCard from "@/components/analysis/study/overview/OverviewCard.vue";
import PathwayMakers from "@/components/analysis/study/overview/PathwayMakers.vue";
import ReasonCounts from "@/components/analysis/study/overview/ReasonCounts.vue";
import SmallPathway from "@/components/analysis/study/overview/SmallPathway.vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import QuestionInvitation from "@/components/analysis/study/question/QuestionInvitation.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { taxonColors } from "@/components/analysis/study/taxonColors";
import TaxonGain from "@/components/analysis/study/who/TaxonGain.vue";
import useStudyMakers from "@/composables/study/useStudyMakers";
import useStudySteps from "@/composables/study/useStudySteps";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import { drawPathway } from "@/logic/processors/pathway/PathwayDrawing";
import { changesText, percentText, shareText, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { changesPerFamily } from "@/logic/processors/study/ProteinChanges";
import { reasonsSummary } from "@/logic/processors/study/ReasonWords";
import { pairsOfSamples } from "@/logic/processors/study/SampleDifferences";
import { sampleShares } from "@/logic/processors/study/StudyParts";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The report at a glance: the answer to every question about the two groups, each with a link to its page. */

/** The answer of a card that needs a test. */
const SMALL_GROUPS = "This needs at least three samples in each group.";
/** The number of families with bars. */
const FAMILIES = 4;

const study = useStudyStore();

const title = computed(() => study.firstGroup && study.secondGroup
    ? `${study.firstGroup.name} compared with ${study.secondGroup.name}`
    : "Overview");

const taxa = useStudyTaxa();
const { species, families, growth, loss } = taxa;
const makers = useStudyMakers();
const steps = useStudySteps();
/** A picture that is much wider than high, for the shape of a card. */
const STEPS_SIZE = { width: 1250, height: 420 };
const stepsDrawing = computed(() => steps.graph.value && steps.places.value.isEnough
    ? drawPathway(steps.graph.value, steps.enzymes.value, STEPS_SIZE)
    : undefined);
const largest = computed(() => growth.value ?? loss.value);

const proteins = computed(() => study.comparison?.proteins ?? []);
const changedFamilies = computed(() => taxa.isLoading.value ? [] : changesPerFamily(proteins.value)
    .slice(0, FAMILIES)
    .map(changes => ({ ...changes, name: taxa.nameOf(changes.id) })));

const tested = computed(() => study.comparison?.pathways.tested ?? 0);
const reasons = computed(() => study.comparison?.pathways.reasons ?? []);
const pathwaysText = computed(() => {
    const clear = reasons.value.length;
    return `${clear === 0 ? "None" : formatNumber(clear)} of the ${plural(tested.value, "pathway", "pathways")} `
        + `${clear < 2 ? "changes" : "change"} clearly.`;
});

const reasonsText = computed(() => {
    if (!study.canTest) {
        return SMALL_GROUPS;
    }
    if (study.lacksPathways) {
        return "The pathways could not be loaded.";
    }
    return reasons.value.length > 0 ? reasonsSummary(reasons.value) : "No pathway changes clearly.";
});

const pairs = computed(() => {
    const differences = study.comparison?.differences.species;
    return differences && pairsOfSamples(differences, study.firstSamples.length);
});

const matchesText = computed(() => {
    const { study: analysed, parts, places } = study;
    if (!analysed || !parts) {
        return "";
    }
    const matched = d3.mean(sampleShares(analysed.totals, analysed.measured, places[0], places[1]).averages)!;
    const [first, second] = parts.microbes.averages;
    return `We found a match for ${shareText(matched)} of the peptides. Microbes make ${shareText(first)} of the protein `
        + `in ${study.firstGroup!.name} and ${shareText(second)} in ${study.secondGroup!.name}.`
        + (Math.min(first, second) < 1 ? " The rest comes from animals and plants." : "");
});
</script>

<style scoped>
.overview-page__cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
    gap: 20px;
}

.overview-page__matches {
    margin: 0 !important;
    font-size: 14px;
    color: var(--ui-text-muted);
}
</style>
