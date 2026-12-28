<template>
    <report-card
        id="animals-and-plants"
        title="Animals and plants"
        result="Part of the whole sample"
    >
        <card-legend groups />
        <sample-heatmap :rows="rows" />
        <template #footer>
            These are no microbes, but for example the host and its food. All other cards leave them out. Everything else
            counts as a microbe: bacteria, archaea, viruses, fungi, algae and other single cells.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import SampleHeatmap from "@/components/analysis/study/who/SampleHeatmap.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** How much of every sample comes from microbes, and how much from each animal and plant. */
const props = defineProps<{
    animalsAndPlants: (TaxonPart & { name: string, isSpecies: boolean })[];
}>();

const study = useStudyStore();

const rows = computed(() => [
    { ...study.parts!.microbes, id: 0, name: "All microbes", isSpecies: false },
    ...props.animalsAndPlants
].map(({ id, name, isSpecies, first, second }) => ({ id, name, isSpecies, shares: [...first, ...second] })));
</script>
