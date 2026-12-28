<template>
    <study-page
        title="Who does what?"
        :facts="facts"
    >
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="pathways.length === 0 && !study.lacksPathways">
                There are too few enzymes to tell anything about a pathway.
            </template>
            <template v-else-if="pathways.length > 0 && clear.length === 0">
                No pathway changes clearly. These are the largest ones.
            </template>
        </template>

        <pathways-missing />
        <makers-card
            v-if="hasTable"
            :pathways="pathways"
            :clear="clear"
            :species="species"
            :families="families"
            :name-of="taxa.nameOf"
        >
            <template #pathway="{ pathway, kind: kindOfMakers }">
                <detail-columns>
                    <sample-details
                        :shares="pathway"
                        :change="pathway.change"
                    >
                        Part of the protein of all microbes.
                    </sample-details>
                    <detail-block title="Who makes it?">
                        <share-list :items="makersOf(pathway, kindOfMakers)" />
                    </detail-block>
                    <chance-details
                        :change="pathway.change"
                        :tests="plural(tested, 'pathway', 'pathways')"
                    />
                    <other-names
                        v-if="pathway.otherNames.length > 0"
                        title="Pathways with the same proteins"
                        :names="pathway.otherNames.map(name => ({ name }))"
                    />
                </detail-columns>
            </template>
            <template #microbe="{ microbe }">
                <taxon-details
                    :taxon="microbe"
                    :parts="taxa.partsOf(microbe)"
                    :tests="testsOf(microbe)"
                >
                    <detail-block
                        v-if="pathwaysOf(microbe).length > 0"
                        title="Where does it do more or less?"
                    >
                        <share-list :items="pathwaysOf(microbe)" />
                        <template #note>A triangle marks a clear change.</template>
                    </detail-block>
                </taxon-details>
            </template>
        </makers-card>

        <template
            v-if="hasTable && study.canTest"
            #sure
        >
            {{ testedText }} But a peptide can only match the species that are in UniProtKB. When the real one is missing,
            its proteins go to a relative, and then such a pair is wrong more often.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import ChanceDetails from "@/components/analysis/study/ChanceDetails.vue";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import MakersCard from "@/components/analysis/study/makers/MakersCard.vue";
import { mainMakerName, makerRows } from "@/components/analysis/study/makers/ShownPathway";
import type { MicrobeKind, ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import OtherNames from "@/components/analysis/study/OtherNames.vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import SampleDetails from "@/components/analysis/study/SampleDetails.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import TaxonDetails from "@/components/analysis/study/who/TaxonDetails.vue";
import useStudyMakers from "@/composables/study/useStudyMakers";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import { percentText, shortName, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Which species and families make every pathway, and how that changes. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { species, families } = taxa;
const { pathways, clear, kind, main } = useStudyMakers();

const hasTable = computed(() => pathways.value.length > 0 && !taxa.isLoading.value);

const facts = computed((): StudyFact[] => taxa.isLoading.value ? [] : [
    { title: "Largest part of what was added", maker: main.value.added, isMore: true },
    { title: "Largest part of what was lost", maker: main.value.lost, isMore: false }
].flatMap(({ title, maker, isMore }) => {
    if (!maker) {
        return [];
    }
    const { name, isSpecies } = mainMakerName(maker, kind.value, taxa.nameOf);
    return [{ title, value: name, note: `${percentText(maker.part)} of it`, isMore, isSpecies }];
}));

const largestOf = ({ averages }: { averages: number[] }) => Math.max(...averages);
const differenceOf = ({ averages: [first, second] }: { averages: [number, number] }) => Math.abs(second - first);

const makersOf = (pathway: ShownPathway, kind: MicrobeKind) => {
    const makers = [...pathway.makers[kind].values()].map(({ microbe, averages, change }) => ({
        id: microbe, name: shortName(taxa.nameOf(microbe)), isSpecies: kind === "species", averages, change
    }));
    const { rows: [{ parts }], hasRest } = makerRows([pathway], kind, makers);
    const unknown = { id: 0, name: `Unknown ${kind}`, averages: parts.at(-1)?.averages ?? [0, 0] };
    return d3.sort([...makers, ...hasRest ? [unknown] : []], maker => -largestOf(maker));
};
const pathwaysOf = (taxon: ShownSpecies | ShownFamily) => d3.sort(pathways.value.flatMap(({ key, name, makers }) => {
    const maker = makers[taxon.kind].get(taxon.id);
    return maker ? [{ id: key, name, averages: maker.averages, change: maker.change }] : [];
}), part => -differenceOf(part));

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
