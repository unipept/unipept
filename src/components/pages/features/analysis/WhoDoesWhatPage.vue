<template>
    <study-page title="Who does what?">
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="pathways.length > 0">
                <template v-if="clear.length === 0">No pathway changes clearly. These are the largest ones.</template>
                <makers-answer
                    v-else-if="!taxa.isLoading.value"
                    v-bind="main"
                    :kind="kind"
                    :name-of="taxa.nameOf"
                />
            </template>
            <template v-else-if="!study.lacksPathways">There are too few enzymes to tell anything about a pathway.</template>
        </template>

        <pathways-missing />
        <makers-card
            v-if="chosen"
            :chosen="chosen.id"
            :pathways="pathways"
            :clear="clear"
            :species="species"
            :families="families"
            @update:chosen="id => choice = id"
        />

        <template
            v-if="chosen"
            #aside
        >
            <chosen-card
                v-if="chosen.pathway"
                kind="pathway"
                :name="chosen.pathway.name"
                :shares="chosen.pathway"
                :change="chosen.pathway.change"
                :tests="plural(tested, 'pathway', 'pathways')"
                label="Chosen pathway, species or family"
            >
                <div v-if="chosenMakers.length > 0">
                    <h3>Who makes it</h3>
                    <share-list
                        :items="chosenMakers"
                        rest="that make less"
                    />
                </div>
            </chosen-card>
            <chosen-taxon-card
                v-else-if="chosen.taxon"
                :taxon="chosen.taxon"
                :species="species"
                :tests="testsOf(chosen.taxon)"
            >
                <div v-if="chosenPathways.length > 0">
                    <h3>Where it does more or less</h3>
                    <share-list
                        :items="chosenPathways"
                        rest="that change less"
                    />
                    <p class="who-does-what__note">
                        Part of the protein of all microbes. A triangle marks a clear change.
                    </p>
                </div>
            </chosen-taxon-card>
        </template>

        <template
            v-if="chosen"
            #sure
        >
            {{ testedText }} But a peptide can only match the species that are in UniProtKB. When the real one is missing,
            its proteins go to a relative, and then such a pair is wrong more often.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed, ref } from "vue";
import ChosenCard from "@/components/analysis/study/ChosenCard.vue";
import MakersAnswer from "@/components/analysis/study/makers/MakersAnswer.vue";
import MakersCard from "@/components/analysis/study/makers/MakersCard.vue";
import { makerRows } from "@/components/analysis/study/makers/ShownPathway";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import ChosenTaxonCard from "@/components/analysis/study/who/ChosenTaxonCard.vue";
import useStudyMakers from "@/composables/study/useStudyMakers";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Which species and families make every pathway, and how that changes. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families } = taxa;
const { pathways, clear, kind, main } = useStudyMakers();

/** The key of a pathway, or the id of a species or family. */
const choice = ref<string | NcbiId>();
/** What the user chose, or else the species that the answer starts with. */
const chosen = computed(() => {
    if (pathways.value.length === 0 || taxa.isLoading.value) {
        return undefined;
    }
    const pathway = pathways.value.find(({ key }) => key === choice.value);
    if (pathway) {
        return { id: pathway.key, pathway };
    }
    const all = [...species.value, ...families.value];
    const byDefault = main.value.added ?? main.value.lost;
    const taxon = all.find(({ id }) => id === choice.value)
        ?? all.find(({ id }) => id === (byDefault?.species ?? byDefault?.family)) ?? all[0];
    return { id: taxon?.id ?? pathways.value[0].key, taxon, pathway: taxon ? undefined : pathways.value[0] };
});

const largestOf = ({ averages }: { averages: number[] }) => Math.max(...averages);
const differenceOf = ({ averages: [first, second] }: { averages: [number, number] }) => Math.abs(second - first);

const chosenMakers = computed(() => {
    const { pathway } = chosen.value ?? {};
    if (!pathway) {
        return [];
    }
    const makers = [...pathway.makers[kind.value].values()].map(({ microbe, averages, change }) => ({
        id: microbe, name: taxa.nameOf(microbe), isSpecies: kind.value === "species", averages, change
    }));
    const { rows: [{ parts }], hasRest } = makerRows([pathway], kind.value, makers);
    const unknown = { id: 0, name: `Unknown ${kind.value}`, averages: parts.at(-1)?.averages ?? [0, 0] };
    return d3.sort([...makers, ...hasRest ? [unknown] : []], maker => -largestOf(maker));
});
const chosenPathways = computed(() => {
    const { taxon } = chosen.value ?? {};
    const parts = taxon ? pathways.value.flatMap(({ key, name, makers }) => {
        const maker = makers[taxon.kind].get(taxon.id);
        return maker ? [{ id: key, name, averages: maker.averages, change: maker.change }] : [];
    }) : [];
    return d3.sort(parts, part => -differenceOf(part));
});

const tested = computed(() => study.comparison?.pathways.tested ?? 0);
const testsOf = ({ kind }: { kind: "species" | "family" }) => kind === "species"
    ? plural(study.comparison?.species.length ?? 0, "species", "species")
    : plural(study.comparison?.families.length ?? 0, "family", "families");
const testedText = computed(() => {
    const { species = [], families = [] } = study.comparison?.makers ?? {};
    const changes = (kind.value === "species" ? species : families).flatMap(({ change }) => change ?? []);
    const clear = changes.filter(({ isClear }) => isClear).length;
    return `We tested every ${kind.value} with every pathway: ${plural(changes.length, "pair", "pairs")}, of which `
        + `${formatNumber(clear)} ${clear === 1 ? "changes" : "change"} clearly.`;
});
</script>

<style scoped>
.chosen-card .who-does-what__note {
    margin-top: 6px !important;
    font-size: 13px;
    color: var(--ui-text-muted);
}
</style>
