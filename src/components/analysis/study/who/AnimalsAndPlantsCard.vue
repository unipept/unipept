<template>
    <report-card
        id="animals-and-plants"
        title="Animals and plants"
        result="Part of the whole sample"
    >
        <template #actions>
            <figure-download
                key="download"
                :figure="() => figure"
                name="animals_and_plants"
            />
            <table-download
                key="table"
                :table="() => taxaTable(animalsAndPlants, 'the whole sample', study)"
                name="animals_and_plants"
            />
        </template>
        <div ref="figure">
            <sample-heatmap :rows="rows" />
        </div>
        <list-pager
            v-model="page"
            :total="animalsAndPlants.length"
            :size="ROWS"
            rows="animals and plants"
        />
        <template #footer>
            These are no microbes, but for example the host and its food. The cards about microbes leave them out. Everything else
            counts as a microbe: bacteria, archaea, viruses, fungi, algae and other single cells.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import ListPager from "@/components/analysis/study/ListPager.vue";
import SampleHeatmap from "@/components/analysis/study/who/SampleHeatmap.vue";
import { taxaTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import useComparedSamples, { MANY_SAMPLES } from "@/composables/study/useComparedSamples";
import { usePage } from "@/composables/useShownRows";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** How much of every sample comes from each animal and plant and, with few samples, from all microbes. */
const props = defineProps<{
    /** The largest one first. What is not known has 0 as its id. */
    animalsAndPlants: (TaxonPart & { name: string, isSpecies: boolean })[];
}>();

const study = useStudyStore();
const samples = useComparedSamples();
const figure = useTemplateRef("figure");

/** The number of animals and plants on a page. */
const ROWS = 10;
const { page, shown } = usePage(computed(() => props.animalsAndPlants), () => ROWS);
const rows = computed(() => [
    // Cells without a number compare by their colour. Next to all microbes, the animals and plants would all be pale
    ...samples.value.length > MANY_SAMPLES ? [] : [{ ...study.parts!.microbes, id: -1, name: "All microbes", isSpecies: false }],
    ...shown.value
].map(({ id, name, isSpecies, first, second }) => ({ id, name, isSpecies, shares: [...first, ...second] })));
</script>
