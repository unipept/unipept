<template>
    <template
        v-for="{ isSpecies, name, verb, share } of sentences"
        :key="share"
    >
        <taxon-name
            :name="name"
            :is-species="isSpecies"
        />
        {{ verb }} {{ share }}.{{ " " }}
    </template>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { mainMakerName } from "@/components/analysis/study/makers/ShownPathway";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import type { MicrobeKind } from "@/components/analysis/study/who/ShownTaxon";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { percentText } from "@/logic/processors/study/ChangeWords";
import type { MainMaker } from "@/logic/processors/study/PathwayMakers";

/** Who is behind the largest part of the changes of the pathways, for example "F. prausnitzii makes 86% of …". */
const props = defineProps<{
    added?: MainMaker;
    lost?: MainMaker;
    /** Whether there are species, or families only. */
    kind: MicrobeKind;
    /** The name of a species or family. */
    nameOf: (id: NcbiId) => string;
}>();

const sentences = computed(() => [
    { maker: props.added, verbs: ["makes", "make"], what: "of what was added" },
    { maker: props.lost, verbs: ["made", "made"], what: "of what was lost" }
].flatMap(({ maker, verbs: [one, several], what }) => {
    if (!maker) {
        return [];
    }
    const { name, isSpecies, isUnknown } = mainMakerName(maker, props.kind, props.nameOf);
    return { name, isSpecies, verb: isUnknown ? several : one, share: `${percentText(maker.part)} ${what}` };
}));
</script>
