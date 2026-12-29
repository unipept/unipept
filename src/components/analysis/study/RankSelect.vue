<template>
    <control-select
        v-model="rank"
        :items="RANKS"
        :width="136"
        aria-label="Rank"
    />
</template>

<script setup lang="ts">
import { rankTitle } from "@/components/analysis/study/who/ShownTaxon";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import { TAXON_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";

/** The control for the rank of the microbes in a card. */
const rank = defineModel<TaxonRank>({ required: true });

const RANKS = TAXON_RANKS.map(value => ({ value, title: rankTitle(value) }));
</script>
