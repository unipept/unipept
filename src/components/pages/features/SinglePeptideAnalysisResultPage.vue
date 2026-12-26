<template>
    <single-peptide-report
        v-if="isValidPeptide(sequence)"
        :peptide="sequence"
        :equate-il="equateIl"
        :tryptic="tryptic"
    />
    <docs-callout
        v-else
        type="warning"
        title="This sequence is not a valid peptide"
        title-tag="h2"
    >
        <p>A peptide consists of {{ MIN_PEPTIDE_LENGTH }} to {{ MAX_PEPTIDE_LENGTH }} letters, one for each amino acid.</p>
    </docs-callout>
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";
import SinglePeptideReport from "@/components/analysis/single/SinglePeptideReport.vue";
import DocsCallout from "@/components/shared/DocsCallout.vue";
import { isValidPeptide, MAX_PEPTIDE_LENGTH, MIN_PEPTIDE_LENGTH } from "@/logic/utils/PeptideSequence";

/**
 * The content of the single peptide page of a peptide, below the search bar: its report. The page makes a new instance
 * for each peptide and settings, so the instance keeps those of the route when it was made, also while it fades out
 * after the route changed.
 */

const route = useRoute();

const sequence = (route.params.sequence as string).toUpperCase();
const equateIl = route.query.equate === "true";
const tryptic = route.query.tryptic === "true";
</script>
