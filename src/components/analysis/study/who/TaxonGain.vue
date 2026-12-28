<template>
    <component :is="taxon.kind === 'species' ? 'em' : 'span'">{{ shortName(taxon.name) }}</component>
    {{ gainText(taxon.averages) }}
</template>

<script setup lang="ts">
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import { gainText, shortName } from "@/logic/processors/study/ChangeWords";

/** The part of a sentence about the species or family that gains or loses most, for example "A. hallii loses most". */
defineProps<{
    taxon: ShownTaxon;
}>();
</script>
