<template>
    <span class="reason-answer">
        <strong>{{ reasonText(reason) }}</strong>
        <span>
            <component
                :is="isSpecies ? 'em' : 'span'"
                v-for="({ text, isSpecies }, i) of sentence"
                :key="i"
            >{{ text }}</component>
        </span>
    </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shortName } from "@/logic/processors/study/ChangeWords";
import type { Contribution } from "@/logic/processors/study/PathwayReasons";
import { mainMicrobes, reasonText } from "@/logic/processors/study/ReasonWords";

/** Why a pathway changes, with the microbe that adds most to it. */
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
    const { number, making } = mainMicrobes(props.reason);
    if (reason === "number" && number) {
        return [{ text: `Most of all: ${direction} ` }, microbe(number)];
    }
    if (reason === "making" && making) {
        return [{ text: "Most of all: " }, microbe(making), makes];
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
        : [{ text: "Many microbes each add a little, or we do not know them" }];
});
</script>

<style scoped>
.reason-answer {
    display: flex;
    flex-direction: column;
    gap: 1px;
    line-height: 20px;
    color: var(--ui-text-muted);
}

.reason-answer strong {
    font-size: 15px;
    font-weight: 500;
    color: var(--ui-text-strong);
}
</style>
