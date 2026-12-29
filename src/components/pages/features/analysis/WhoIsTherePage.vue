<template>
    <study-page
        title="Who is there?"
        :facts="facts"
    >
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="areNamesKnown && samplesWithoutMicrobes.length === 0 && !growth && !loss">
                No {{ species.length > 0 ? "species" : "family" }} changes clearly.
            </template>
        </template>

        <ui-callout
            v-if="samplesWithoutMicrobes.length > 0"
            type="warning"
        >
            <p>
                {{ samplesWithoutMicrobes.map(({ name }) => name).join(", ") }}: no peptide comes from a microbe, so
                nothing is tested. Leave these samples out to compare the microbes of the others.
            </p>
        </ui-callout>
        <p
            v-if="taxa.isLoading.value"
            role="status"
        >
            Looking up the names…
        </p>
        <ui-callout
            v-else-if="!areNamesKnown"
            type="warning"
        >
            <p>
                The names of the organisms could not be looked up, so we cannot show which of them belong together.
                <button
                    type="button"
                    class="ui-link"
                    @click="retry"
                >
                    Try again
                </button>
            </p>
        </ui-callout>
        <template v-else>
            <all-organisms-card
                v-if="tree && tree.children.length > 0"
                :tree="tree"
                @show="showInTable"
            />
            <taxa-card
                v-if="species.length + families.length > 0"
                v-model:rank="rank"
                v-model:search="search"
                :taxa="ofRank.taxa.value"
                :parts-of="taxa.partsOf"
                :lineage-of="lineageOf"
                :is-loading="ofRank.isLoading.value"
            />
            <unrecognised-card
                :unrecognised="study.parts!.unrecognised"
                :has-microbes="species.length + families.length > 0"
                :name-of="taxa.nameOf"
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
import * as d3 from "d3";
import { computed, nextTick, ref } from "vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import AllOrganismsCard from "@/components/analysis/study/who/AllOrganismsCard.vue";
import AnimalsAndPlantsCard from "@/components/analysis/study/who/AnimalsAndPlantsCard.vue";
import type { ShownTaxon, TaxonRank } from "@/components/analysis/study/who/ShownTaxon";
import TaxaCard from "@/components/analysis/study/who/TaxaCard.vue";
import UnrecognisedCard from "@/components/analysis/study/who/UnrecognisedCard.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import useOrganismTree from "@/composables/study/useOrganismTree";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import useTaxaOfRank from "@/composables/study/useTaxaOfRank";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import { gainText, shareText, shortName, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { TREE_RANKS } from "@/logic/processors/study/OrganismTree";
import { restOf } from "@/logic/processors/study/StudyParts";
import type { SampleShares } from "@/logic/processors/study/StudyParts";
import { formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** The microbes in the samples of both groups at the rank that the user chooses, and which of them there is more or less of. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families, growth, loss } = taxa;
const { tree, ...ofTree } = useOrganismTree();
const areNamesKnown = computed(() => !taxa.isLoading.value && !taxa.hasFailed.value && !ofTree.hasFailed.value);
const retry = () => {
    taxa.retry();
    ofTree.retry();
};

const sharesOf = ({ averages }: SampleShares) => averages.map(shareText).join(" → ");
/** Not there when the species of all microbes are known. */
const unknownSpecies = computed(() =>
    [study.parts?.unrecognised.species].find(part => part && d3.sum(part.averages) > 0));
const facts = computed((): StudyFact[] => !areNamesKnown.value ? [] : [
    { title: "Species", value: formatNumber(species.value.length) },
    { title: "Families", value: formatNumber(families.value.length) },
    ...[growth.value, loss.value].flatMap(taxon => taxon ? [{
        title: gainText(taxon.averages).replace(/^./, first => first.toUpperCase()),
        value: shortName(taxon.name),
        note: sharesOf(taxon),
        isMore: taxon === growth.value,
        isSpecies: taxon.kind === "species"
    }] : []),
    ...unknownSpecies.value ? [{ title: "Species not known", value: sharesOf(unknownSpecies.value) }] : []
]);

const chosenRank = ref<TaxonRank>();
/** The species, or the families when no species is known, until the user chooses. */
const rank = computed({
    get: () => chosenRank.value ?? (species.value.length > 0 ? "species" : "family"),
    set: value => chosenRank.value = value
});
const ofRank = useTaxaOfRank(() => rank.value, taxa);

/** What the user looks for in the table. */
const search = ref("");
const lineageOf = ({ id }: ShownTaxon) => TREE_RANKS
    .map(rank => taxa.taxonAt(id, rank as NcbiRank))
    .filter(higher => higher !== 0 && higher !== id)
    .map(taxa.nameOf);
const showInTable = async (rankInTable: TaxonRank, name: string) => {
    rank.value = rankInTable;
    search.value = name;
    await nextTick();
    document.getElementById("microbes")?.scrollIntoView();
};

/** A smaller amount is written as <0.01%, and can be a rounding error. It has no row. */
const MIN_REST = 0.0001;
/**
 * The species, and the families of which no species is known. The largest one comes first. The last row is what comes
 * from animals and plants that are not known, so that the rows and the microbes are the whole sample together.
 */
const animalsAndPlants = computed(() => {
    const { species = [], families = [] } = study.parts?.animalsAndPlants ?? {};
    const familiesOfSpecies = new Set(species.map(({ id }) => taxa.taxonAt(id, NcbiRank.Family)));
    const known = d3.sort([
        ...species.map(part => ({ ...part, isSpecies: true })),
        ...families.filter(({ id }) => !familiesOfSpecies.has(id)).map(part => ({ ...part, isSpecies: false }))
    ], ({ averages }) => -d3.sum(averages)).map(part => ({ ...part, name: taxa.nameOf(part.id) }));
    const rest = study.parts && restOf([study.parts.microbes, ...known]);
    return rest && Math.max(...rest.averages) >= MIN_REST
        ? [...known, { ...rest, id: 0, isSpecies: false, name: "Other animals and plants" }]
        : known;
});

const samplesWithoutMicrobes = computed(() => {
    const { first = [], second = [] } = study.parts?.microbes ?? {};
    return [...study.firstSamples, ...study.secondSamples].filter((_, i) => [...first, ...second][i] === 0);
});
</script>
