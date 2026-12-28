<template>
    <study-page title="Who is there?">
        <template #answer>
            <template v-if="!taxa.isLoading.value">
                <strong>{{ taxa.countText.value }}</strong>
                <template v-if="growth">{{ " " }}<taxon-gain :taxon="growth" shares /> of all microbes.</template>
                <template v-if="loss">
                    {{ " " }}<taxon-gain :taxon="loss" shares />{{ growth ? "." : " of all microbes." }}
                </template>
                <template v-if="!growth && !loss">
                    {{ " " }}{{ study.canTest
                        ? `No ${species.length > 0 ? "species" : "family"} changes clearly.`
                        : "The groups are too small to tell which changes are clear." }}
                </template>
            </template>
        </template>

        <ui-callout
            v-if="samplesWithoutMicrobes.length > 0"
            type="warning"
        >
            <p>
                {{ samplesWithoutMicrobes.map(({ name }) => name).join(", ") }}: no peptide comes from a microbe. Leave
                these samples out to compare the microbes of the others.
            </p>
        </ui-callout>
        <p
            v-if="taxa.isLoading.value"
            role="status"
        >
            Looking up the names…
        </p>
        <template v-else>
            <taxa-card
                v-if="species.length + families.length > 0"
                v-model:rank="rank"
                :taxa="ofRank.taxa.value"
                :parts-of="taxa.partsOf"
                :is-loading="ofRank.isLoading.value"
            />
            <animals-and-plants-card
                v-if="animalsAndPlants.length > 0"
                :animals-and-plants="animalsAndPlants"
            />
        </template>

        <template #sure>
            A species is here when at least five peptides match no other species, or when it fits almost as well as such a
            species of its genus. But a peptide can only match the species that are in UniProtKB. When the real one is
            missing, a relative takes its place. Its genus or family is then often still right.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import AnimalsAndPlantsCard from "@/components/analysis/study/who/AnimalsAndPlantsCard.vue";
import type { TaxonRank } from "@/components/analysis/study/who/ShownTaxon";
import TaxaCard from "@/components/analysis/study/who/TaxaCard.vue";
import TaxonGain from "@/components/analysis/study/who/TaxonGain.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import useTaxaOfRank from "@/composables/study/useTaxaOfRank";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import useStudyStore from "@/store/StudyStore";

/** The microbes in the samples of both groups at the rank that the user chooses, and which of them there is more or less of. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families, growth, loss } = taxa;

const chosenRank = ref<TaxonRank>();
/** The species, or the families when no species is known, until the user chooses. */
const rank = computed({
    get: () => chosenRank.value ?? (species.value.length > 0 ? "species" : "family"),
    set: value => chosenRank.value = value
});
const ofRank = useTaxaOfRank(() => rank.value, taxa);

/** The species, and the families of which no species is known. */
const animalsAndPlants = computed(() => {
    const { species = [], families = [] } = study.parts?.animalsAndPlants ?? {};
    const known = new Set(species.map(({ id }) => taxa.taxonAt(id, NcbiRank.Family)));
    return [
        ...species.map(part => ({ ...part, isSpecies: true })),
        ...families.filter(({ id }) => !known.has(id)).map(part => ({ ...part, isSpecies: false }))
    ].map(part => ({ ...part, name: taxa.nameOf(part.id) }));
});

const samplesWithoutMicrobes = computed(() => {
    const { first = [], second = [] } = study.parts?.microbes ?? {};
    return [...study.firstSamples, ...study.secondSamples].filter((_, i) => [...first, ...second][i] === 0);
});
</script>
