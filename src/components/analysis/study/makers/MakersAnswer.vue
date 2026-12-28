<template>
    <template
        v-for="{ isSpecies, name, verb, share } of sentences"
        :key="name"
    >
        <component :is="isSpecies ? 'em' : 'span'">{{ name }}</component>
        {{ verb }} <strong>{{ share }}</strong>.{{ " " }}
    </template>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { percentText, shortName } from "@/logic/processors/study/ChangeWords";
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
    const { species, family, part } = maker;
    const isUnknown = !species && props.kind === "species";
    const name = shortName(props.nameOf(species ?? family));
    return {
        isSpecies: Boolean(species),
        name: isUnknown ? `Unknown species of ${name}` : name,
        verb: isUnknown ? several : one,
        share: `${percentText(part)} ${what}`
    };
}));
</script>
