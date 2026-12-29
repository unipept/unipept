<template>
    <report-card
        id="unrecognised"
        title="Not recognised"
        result="Protein of which we cannot tell the species. A common species that is missing in UniProtKB is in here"
        aria-labelledby="unrecognised"
    >
        <template #actions>
            <figure-download
                key="download"
                :figure="() => figure"
                name="not_recognised"
            />
        </template>
        <div ref="figure">
            <card-legend groups />
            <study-table :min-width="560">
                <thead>
                    <tr>
                        <th scope="col">What we do not know</th>
                        <th scope="col">
                            Every sample
                            <share-strip part="scale" />
                        </th>
                        <th scope="col">Average</th>
                    </tr>
                </thead>
                <tbody>
                    <tr
                        v-for="{ name, whole, shares } of rows"
                        :key="name"
                    >
                        <th scope="row">
                            <span class="study-table__name">{{ name }}</span>
                            <span class="study-table__note">{{ whole }}</span>
                        </th>
                        <td>
                            <share-strip
                                part="samples"
                                :first="shares.first"
                                :second="shares.second"
                            />
                        </td>
                        <td>{{ shares.averages.map(shareText).join(" → ") }}</td>
                    </tr>
                </tbody>
            </study-table>
        </div>
        <template
            v-if="largest"
            #footer
        >
            The largest part of the protein without a species, but with a known family, is of {{ nameOf(largest.id) }}
            ({{ largest.averages.map(shareText).join(" → ") }} of all microbes).
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText } from "@/logic/processors/study/ChangeWords";
import type { Unrecognised } from "@/logic/processors/study/StudyParts";

/** How much protein has no match, no species or no family, in every sample. */
const props = defineProps<{
    unrecognised: Unrecognised;
    hasMicrobes: boolean;
    nameOf: (id: NcbiId) => string;
}>();

const figure = useTemplateRef("figure");

const rows = computed(() => [
    { name: "No match", whole: "Part of all measured peptides", shares: props.unrecognised.match },
    ...props.hasMicrobes ? [
        { name: "Species not known", whole: "Part of all microbes", shares: props.unrecognised.species },
        { name: "Family not known", whole: "Part of all microbes", shares: props.unrecognised.family }
    ] : []
]);
const largest = computed(() => props.unrecognised.families.at(0));
</script>
