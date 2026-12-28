<template>
    <component :is="taxon.kind === 'species' ? 'em' : 'span'">{{ shortName(taxon.name) }}</component>
    {{ text }}
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import { gainText, shareText, shortName } from "@/logic/processors/study/ChangeWords";

/** The part of a sentence about the species or family that gains or loses most, for example "A. hallii loses most". */
const props = defineProps<{
    taxon: ShownTaxon;
    /** Adds the share in both groups. */
    shares?: boolean;
}>();

const text = computed(() => {
    const [first, second] = props.taxon.averages;
    const gain = gainText([first, second]);
    return props.shares ? `${gain}, from ${shareText(first)} to ${shareText(second)}` : gain;
});
</script>
