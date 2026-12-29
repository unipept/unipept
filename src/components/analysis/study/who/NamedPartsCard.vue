<template>
    <report-card
        id="known"
        title="Known and unknown"
        result="How much of all measured peptides we could give a name"
        aria-labelledby="known"
    >
        <template #actions>
            <figure-download
                key="download"
                :figure="() => figure"
                name="known_and_unknown"
            />
            <table-download
                key="table"
                :table="() => namedPartsTable(layers, study)"
                name="known_and_unknown"
            />
        </template>
        <div ref="figure">
            <stacked-bars
                :layers="layers"
                title="We know"
            />
        </div>
        <template
            v-if="largest"
            #footer
        >
            Of the families with an unknown species, {{ nameOf(largest.id) }} has the most protein. The real species may be
            missing in UniProtKB, or the peptides are the same in more than one species.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import { namedPartsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import { UNKNOWN_COLOR } from "@/components/analysis/study/taxonColors";
import StackedBars from "@/components/analysis/study/who/StackedBars.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { NAMED_PARTS, namedParts } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** How much of every sample has the name of a species, of a family or of a higher group, and how much has none. */
defineProps<{
    nameOf: (id: NcbiId) => string;
}>();

const study = useStudyStore();

const figure = useTemplateRef("figure");

const PARTS: Record<typeof NAMED_PARTS[number], { name: string, color: string }> = {
    species: { name: "The species", color: "var(--ui-named-species)" },
    family: { name: "Only the family", color: "var(--ui-named-family)" },
    higher: { name: "Only a higher group", color: "var(--ui-named-higher)" },
    animalsAndPlants: { name: "It is an animal or plant", color: "var(--ui-named-animals)" },
    none: { name: "Nothing: no match in UniProtKB", color: UNKNOWN_COLOR }
};
const layers = computed(() => {
    const { first, second } = namedParts(study.parts!);
    return NAMED_PARTS.map(part => ({ ...PARTS[part], shares: [...first, ...second].map(sample => sample[part]) }));
});

const largest = computed(() => study.parts!.unrecognised.families.at(0));
</script>
