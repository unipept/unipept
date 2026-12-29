<template>
    <span>
        <taxon-name
            v-for="({ text, isSpecies }, i) of sentence"
            :key="i"
            :name="text"
            :is-species="isSpecies"
        />.
    </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shortName } from "@/logic/processors/study/ChangeWords";
import type { Contribution } from "@/logic/processors/study/PathwayReasons";
import { mainMicrobes } from "@/logic/processors/study/ReasonWords";

/** Which microbes add most to the change of a pathway, and how. */
const props = defineProps<{
    reason: ShownReason;
    /** The name of a species or family. */
    nameOf: (id: NcbiId) => string;
}>();

/** A piece of the sentence, with the spaces around it. */
interface Piece {
    text: string;
    isSpecies?: boolean;
}

const microbe = ({ species, family }: Contribution): Piece => species === undefined
    ? { text: props.nameOf(family) }
    : { text: shortName(props.nameOf(species)), isSpecies: true };

const sentence = computed((): Piece[] => {
    const { reason, averages: [first, second] } = props.reason;
    const direction = second > first ? "more" : "less";
    const start = second > first ? "More " : "Less ";
    const makes = { text: ` makes ${direction} of it` };
    const many = { text: "Many microbes each add a little, or we do not know them" };
    const { number, making } = mainMicrobes(props.reason);
    // One clear reason does not need a microbe of the other one
    if (reason === "number") {
        return number ? [{ text: `Most of all: ${direction} ` }, microbe(number)] : [many];
    }
    if (reason === "making") {
        return making ? [{ text: "Most of all: " }, microbe(making), makes] : [many];
    }
    if (number && number === making) {
        return [{ text: start }, microbe(number), { text: `, and each one makes ${direction} of it` }];
    }
    if (number && making) {
        return [{ text: start }, microbe(number), { text: ", and " }, microbe(making), makes];
    }
    if (number) {
        return [{ text: start }, microbe(number)];
    }
    return making
        ? [microbe(making), makes]
        : [many];
});
</script>
