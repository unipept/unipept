<template>
    <study-page title="Who is there?">
        <template #answer>
            <template v-if="!names.isLoading.value">
                <strong>
                    {{ species.length > 0 ? plural(species.length, "species", "species") : "No species" }} and
                    {{ plural(families.length, "family", "families") }}.
                </strong>
                <template v-if="growth">
                    <component :is="nameTag">{{ shortName(growth.name) }}</component>
                    {{ growth.averages[0] === 0 ? "is new" : "gains most" }}, from {{ shareText(growth.averages[0]) }} to
                    {{ shareText(growth.averages[1]) }} of all microbes.
                </template>
                <template v-if="loss">
                    <component :is="nameTag">{{ shortName(loss.name) }}</component>
                    {{ lossText(loss.averages) }}, from {{ shareText(loss.averages[0]) }} to
                    {{ shareText(loss.averages[1]) }}{{ growth ? "" : " of all microbes" }}.
                </template>
                <template v-if="!growth && !loss">
                    {{ study.canTest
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
import ChosenTaxonCard from "@/components/analysis/study/who/ChosenTaxonCard.vue";
import FamiliesCard from "@/components/analysis/study/who/FamiliesCard.vue";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import SpeciesCard from "@/components/analysis/study/who/SpeciesCard.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText } from "@/logic/processors/study/ChangeWords";
import { largestClearChanges } from "@/logic/processors/study/StudyParts";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The species and families in the samples of both groups, and which of them there is more or less of. */

const study = useStudyStore();

const names = useTaxonNames(() => {
    if (!study.parts) {
        return [];
    }
    const { species, families, animalsAndPlants } = study.parts;
    return [...species, ...families, ...animalsAndPlants.species, ...animalsAndPlants.families].map(({ id }) => id);
});

/** The number of species with a colour of their own. More colours are hard to tell apart. */
const COLORS = 8;

const species = computed((): ShownSpecies[] => (study.parts?.species ?? []).map((part, i) => {
    const family = names.familyOf(part.id);
    return {
        ...part,
        kind: "species",
        name: names.nameOf(part.id),
        color: i < COLORS ? `var(--ui-taxon-${i + 1})` : "var(--ui-taxon-other)",
        change: study.comparison?.species.find(({ key }) => key === part.id),
        family,
        familyName: family ? names.nameOf(family) : "",
        ownPeptides: study.study!.ownPeptides.get(part.id) ?? 0
    };
}));
const families = computed((): ShownFamily[] => (study.parts?.families ?? []).map(part => ({
    ...part,
    kind: "family",
    name: names.nameOf(part.id),
    change: study.comparison?.families.find(({ key }) => key === part.id),
    nextToMiddle: study.comparison?.familiesNextToMiddle.find(({ key }) => key === part.id)
})));
/** The species, and the families of which no species is known. */
const animalsAndPlants = computed(() => {
    const { species = [], families = [] } = study.parts?.animalsAndPlants ?? {};
    const known = new Set(species.map(({ id }) => names.familyOf(id)));
    return [...species, ...families.filter(({ id }) => !known.has(id))]
        .map(part => ({ ...part, name: names.nameOf(part.id) }));
});

const samplesWithoutMicrobes = computed(() => {
    const { first = [], second = [] } = study.parts?.microbes ?? {};
    return [...study.firstSamples, ...study.secondSamples].filter((_, i) => [...first, ...second][i] === 0);
});

/** The answer is about species, or about families when no species is known. */
const largest = computed((): { growth?: ShownSpecies | ShownFamily, loss?: ShownSpecies | ShownFamily } =>
    species.value.length > 0 ? largestClearChanges(species.value) : largestClearChanges(families.value));
const nameTag = computed(() => species.value.length > 0 ? "em" : "span");
const growth = computed(() => largest.value.growth);
const loss = computed(() => largest.value.loss);

/** "F. prausnitzii" for "Faecalibacterium prausnitzii". Names of another form, such as "Prevotella sp. 1", stay whole. */
const shortName = (name: string) => name.replace(/^([A-Z])[a-z]+ (?=[a-z-]+$)/, "$1. ");
const lossText = ([first, second]: [number, number]) =>
    second === 0 ? "disappears" : second < first / 5 ? "almost disappears" : "loses most";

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
