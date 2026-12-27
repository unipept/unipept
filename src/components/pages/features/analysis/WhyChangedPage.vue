<template>
    <study-page title="Why did it change?">
        <template #answer>
            <template v-if="!study.canTest">
                {{ TOO_SMALL_TEXT }}
            </template>
            <template v-else>
                A pathway can grow for two reasons: <strong>there are more of the microbes</strong> that do it, or
                <strong>the same microbes make more of it</strong>.
                <template v-if="reasons.length > 0">{{ reasonsSummary(reasons) }}</template>
                <template v-else-if="tested > 0">
                    Here, no pathway changes clearly. That does not mean that nothing changes. With few samples, or
                    samples that differ a lot, most changes stay hidden.
                </template>
                <template v-else-if="!study.lacksPathways">
                    Here, there are too few enzymes to tell anything about a pathway.
                </template>
            </template>
        </template>

        <pathways-missing />
        <template v-if="reasons.length > 0">
            <p
                v-if="taxa.isLoading.value || functions.isLoading.value"
                role="status"
            >
                Looking up the names…
            </p>
            <reasons-card
                v-else
                :reasons="shown"
                :tested="tested"
                :name-of="taxa.nameOf"
            />
        </template>

        <template
            v-if="reasons.length > 0"
            #sure
        >
            We only name a reason when it is clearly larger than the other one. But a peptide can only match the species
            that are in UniProtKB. When the real one is missing, a relative takes its place, and the reason is wrong more
            often.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { COLORS, taxonColor, UNKNOWN_COLOR } from "@/components/analysis/study/taxonColors";
import ReasonsCard from "@/components/analysis/study/why/ReasonsCard.vue";
import type { MicrobeKind, ReasonPart, ShownReason } from "@/components/analysis/study/why/ShownReason";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shortName, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { functionName } from "@/logic/processors/study/FunctionNames";
import type { Contribution, PathwayReason } from "@/logic/processors/study/PathwayReasons";
import { reasonsSummary } from "@/logic/processors/study/ReasonWords";
import useStudyStore from "@/store/StudyStore";

/** Why the pathways of all microbes together change: there are more of the microbes, or each of them makes more. */

const study = useStudyStore();

const tested = computed(() => study.comparison?.pathways.tested ?? 0);
const reasons = computed(() => study.comparison?.pathways.reasons ?? []);

const taxa = useTaxonNames(() => [...new Set(
    reasons.value.flatMap(({ contributions }) => contributions.flatMap(({ species, family }) => [species ?? 0, family]))
)].filter(id => id !== 0));
const functions = useFunctionNames(() => reasons.value.map(({ key }) => key));
const nameOf = (pathway: string) => functionName(pathway, functions.definitionOf(pathway)?.name);

/** The species and families that have a colour of their own, the same as on the page "Who is there?". */
const colored = computed((): Record<MicrobeKind, NcbiId[]> => ({
    species: study.parts!.species.slice(0, COLORS).map(({ id }) => id),
    family: study.parts!.families.slice(0, COLORS).map(({ id }) => id)
}));
const OTHERS: Record<MicrobeKind, string> = { species: "Other species", family: "Other families" };
const NOT_KNOWN: Record<MicrobeKind, string> = { species: "Species unknown", family: "Family unknown" };

/** The parts of the bars: the microbes with a colour, then the others together, then those of which the kind is unknown. */
const partsOf = ({ contributions, unknown }: PathwayReason, kind: MicrobeKind): ReasonPart[] => {
    const placeOf = ({ [kind]: id }: Contribution) => {
        const place = colored.value[kind].indexOf(id ?? 0);
        return place >= 0 ? place : id ? COLORS : COLORS + 1;
    };
    const parts = d3.rollups(contributions, all => ({
        number: d3.sum(all, ({ number }) => number), making: d3.sum(all, ({ making }) => making)
    }), placeOf).map(([place, sums]): ReasonPart => ({
        ...sums,
        place,
        name: place < COLORS ? shortName(taxa.nameOf(colored.value[kind][place])) : (place === COLORS ? OTHERS : NOT_KNOWN)[kind],
        color: place <= COLORS ? taxonColor(place) : UNKNOWN_COLOR,
        isSpecies: kind === "species" && place < COLORS
    }));
    const withoutReason = {
        number: unknown, making: 0, place: COLORS + 2, name: NOT_KNOWN[kind], color: UNKNOWN_COLOR, isSpecies: false,
        isUnknown: true
    };
    return [...parts.sort((a, b) => a.place - b.place), ...unknown === 0 ? [] : [withoutReason]];
};

const sizeOf = ({ averages: [first, second] }: PathwayReason) => Math.abs(second - first);
const shown = computed(() => reasons.value
    .map((reason): ShownReason => ({
        ...reason,
        name: nameOf(reason.key),
        otherNames: reason.samePeptides.map(nameOf),
        parts: { species: partsOf(reason, "species"), family: partsOf(reason, "family") }
    }))
    .sort((a, b) => sizeOf(b) - sizeOf(a)));
</script>
