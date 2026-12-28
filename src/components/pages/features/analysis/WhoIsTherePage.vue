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
        <template v-if="chosenTaxon">
            <species-card
                :chosen="chosenId.species"
                :species="species"
                :colored="COLORS"
                :animals-and-plants="animalsAndPlants"
                @update:chosen="id => choose('species', id!)"
            />
            <families-card
                v-if="families.length > 0"
                :chosen="chosenId.family"
                :families="families"
                @update:chosen="id => choose('family', id!)"
            />
        </template>

        <template #aside>
            <chosen-taxon-card
                v-if="chosenTaxon"
                :taxon="chosenTaxon"
                :members="species.filter(({ family }) => family === chosenTaxon!.id)"
                :tests="tests"
            />
        </template>

        <template #sure>
            A species is here when at least five peptides match no other species, or when it fits almost as well as such a
            species of its genus. But a peptide can only match the species that are in UniProtKB. When the real one is
            missing, a relative takes its place.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { COLORS } from "@/components/analysis/study/taxonColors";
import ChosenTaxonCard from "@/components/analysis/study/who/ChosenTaxonCard.vue";
import FamiliesCard from "@/components/analysis/study/who/FamiliesCard.vue";
import SpeciesCard from "@/components/analysis/study/who/SpeciesCard.vue";
import TaxonGain from "@/components/analysis/study/who/TaxonGain.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The species and families in the samples of both groups, and which of them there is more or less of. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families, growth, loss } = taxa;

/** The species, and the families of which no species is known. */
const animalsAndPlants = computed(() => {
    const { species = [], families = [] } = study.parts?.animalsAndPlants ?? {};
    const known = new Set(species.map(({ id }) => taxa.familyOf(id)));
    return [...species, ...families.filter(({ id }) => !known.has(id))]
        .map(part => ({ ...part, name: taxa.nameOf(part.id) }));
});

const samplesWithoutMicrobes = computed(() => {
    const { first = [], second = [] } = study.parts?.microbes ?? {};
    return [...study.firstSamples, ...study.secondSamples].filter((_, i) => [...first, ...second][i] === 0);
});

const choice = ref<{ kind: "species" | "family", id: NcbiId }>();
const choose = (kind: "species" | "family", id: NcbiId) => {
    choice.value = { kind, id };
};
/** What the user chose, or else the species that the answer above the cards starts with. */
const chosenTaxon = computed(() =>
    (choice.value?.kind === "family" ? families.value : species.value).find(({ id }) => id === choice.value?.id)
        ?? growth.value ?? loss.value ?? species.value[0] ?? families.value[0]);
const chosenId = computed(() => ({ [chosenTaxon.value!.kind]: chosenTaxon.value!.id }));

const tests = computed(() => chosenTaxon.value?.kind === "family"
    ? plural(study.comparison?.families.length ?? 0, "family", "families")
    : plural(study.comparison?.species.length ?? 0, "species", "species"));
</script>
