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
            v-model:rank="rank"
            :pathways="pathways"
            :clear="clear"
            :taxa="ofRank.taxa.value"
            :most-taxa="Math.max(taxa.species.value.length, taxa.families.value.length)"
            :is-loading="ofRank.isLoading.value"
        >
            <template #pathway="{ pathway }">
                <detail-columns>
                    <sample-details
                        :shares="pathway"
                        :change="pathway.change"
                    >
                        Part of the protein of all microbes.
                    </sample-details>
                    <detail-block title="Who makes it?">
                        <share-list :items="makersIn(pathway)" />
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
                    :tests="plural(testedTaxa, RANK_NAMES[rank].one, RANK_NAMES[rank].many)"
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
import { mainMakerName, makerRows, makersOf } from "@/components/analysis/study/makers/ShownPathway";
import type { ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import OtherNames from "@/components/analysis/study/OtherNames.vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import SampleDetails from "@/components/analysis/study/SampleDetails.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import TaxonDetails from "@/components/analysis/study/who/TaxonDetails.vue";
import useStudyMakers from "@/composables/study/useStudyMakers";
import useStudyTaxa from "@/composables/study/useStudyTaxa";
import useTaxaOfRank from "@/composables/study/useTaxaOfRank";
import { percentText, shortName, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Which microbes make every pathway, and how that changes. The user chooses the rank of the microbes. */

const study = useStudyStore();

const taxa = useStudyTaxa();
const { rank, ...ofRank } = useTaxaOfRank(taxa);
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

const makersIn = (pathway: ShownPathway) => {
    const makers = makersOf(pathway.makers, ofRank.taxa.value).map(({ name, kind, ...maker }) =>
        ({ ...maker, name: shortName(name), isSpecies: kind === "species" }));
    const { rows: [{ parts }], hasRest } = makerRows([pathway], rank.value, makers);
    const unknown = { id: 0, name: `Unknown ${RANK_NAMES[rank.value].one}`, averages: parts.at(-1)?.averages ?? [0, 0] };
    return d3.sort([...makers, ...hasRest ? [unknown] : []], maker => -largestOf(maker));
};
const pathwaysOf = (taxon: ShownTaxon) => d3.sort(pathways.value.flatMap(({ key, name, makers }) => {
    const maker = makers[taxon.kind].get(taxon.id);
    return maker ? [{ id: key, name, averages: maker.averages, change: maker.change }] : [];
}), part => -largestOf(part));

const tested = computed(() => study.comparison?.pathways.tested ?? 0);
const testedTaxa = computed(() => ofRank.taxa.value.filter(({ change }) => change).length);
const testedText = computed(() => {
    const changes = study.comparison!.makers!.perRank[rank.value].flatMap(({ change }) => change ?? []);
    const clear = changes.filter(({ isClear }) => isClear).length;
    return `We tested every ${RANK_NAMES[rank.value].one} with every pathway: ${plural(changes.length, "pair", "pairs")}, of which `
        + `${formatNumber(clear)} ${clear === 1 ? "changes" : "change"} clearly.`;
});
</script>
