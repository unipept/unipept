<template>
    <study-page
        title="Why did it change?"
        :facts="facts"
    >
        <template #answer>
            <template v-if="!study.canTest">
                {{ TOO_SMALL_TEXT }}
            </template>
            <template v-else>
                A pathway grows when there are more of the microbes that do it, or when the same microbes make more of it.
                <template v-if="reasons.length === 0 && tested > 0">
                    Here, no pathway changes clearly. That does not mean that nothing changes. With few samples, or
                    samples that differ a lot, most changes stay hidden.
                </template>
                <template v-else-if="samplesWithoutMicrobes.length > 0">
                    Here, nothing is compared, because no peptide of {{ samplesWithoutMicrobes.join(", ") }} comes from a
                    microbe.
                </template>
                <template v-else-if="reasons.length === 0 && !study.lacksPathways">
                    Here, there are too few enzymes to tell anything about a pathway.
                </template>
            </template>
        </template>

        <pathways-missing />
        <p v-if="reasons.length === 0 && !study.lacksPathways">
            How much there is of every pathway is under
            <router-link :to="{ name: 'mpaStudyChanged', hash: '#functions' }">All functions</router-link>.
        </p>
        <template v-if="reasons.length > 0">
            <names-loading v-if="taxa.isLoading.value || functions.isLoading.value" />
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
import NamesLoading from "@/components/analysis/study/NamesLoading.vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { COLORS, OTHER_COLOR, taxonColor, UNKNOWN_COLOR } from "@/components/analysis/study/taxonColors";
import ReasonsCard from "@/components/analysis/study/why/ReasonsCard.vue";
import type { MicrobeKind } from "@/components/analysis/study/who/ShownTaxon";
import type { ReasonPart, ShownReason } from "@/components/analysis/study/why/ShownReason";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import useSamplesWithoutMicrobes from "@/composables/study/useSamplesWithoutMicrobes";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shortName, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { functionName } from "@/logic/processors/study/FunctionNames";
import type { Contribution, PathwayReason } from "@/logic/processors/study/PathwayReasons";
import { changeSize } from "@/logic/processors/study/StudyParts";
import { reasonCounts } from "@/logic/processors/study/ReasonWords";
import { formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Why the pathways of all microbes together change: there are more of the microbes, or each of them makes more. */

const study = useStudyStore();

const tested = computed(() => study.comparison?.pathways.tested ?? 0);
const reasons = computed(() => study.comparison?.pathways.reasons ?? []);
const samplesWithoutMicrobes = useSamplesWithoutMicrobes();
const facts = computed((): StudyFact[] => reasons.value.length === 0 ? [] : [
    { title: "Pathways that change", value: formatNumber(reasons.value.length) },
    ...reasonCounts(reasons.value)
        .filter(({ all }) => all > 0)
        .map(({ title, all }) => ({ title, value: formatNumber(all) }))
]);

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
/** Their short names. When two of them would look the same, both are written in full. */
const coloredNames = computed(() => {
    const names = colored.value.species.map(taxa.nameOf);
    const short = names.map(shortName);
    return {
        species: short.map((name, i) => short.indexOf(name) === short.lastIndexOf(name) ? name : names[i]),
        family: colored.value.family.map(taxa.nameOf)
    };
});
const OTHERS: Record<MicrobeKind, string> = { species: "Other species", family: "Other families" };
const NOT_KNOWN: Record<MicrobeKind, string> = { species: "Species unknown", family: "Family unknown" };
/** The same without a reason, because the microbes can also be too rare. */
const NO_REASON: Record<MicrobeKind, string> = { species: "Species unknown or too rare", family: "Family unknown or too rare" };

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
        name: place < COLORS ? coloredNames.value[kind][place] : (place === COLORS ? OTHERS : NOT_KNOWN)[kind],
        color: taxonColor(place) ?? (place === COLORS ? OTHER_COLOR : UNKNOWN_COLOR),
        isSpecies: kind === "species" && place < COLORS
    }));
    const withoutReason = {
        number: unknown, making: 0, place: COLORS + 2, name: NO_REASON[kind], color: UNKNOWN_COLOR, isSpecies: false,
        isUnknown: true
    };
    return [...parts.sort((a, b) => a.place - b.place), ...unknown === 0 ? [] : [withoutReason]];
};

const shown = computed(() => reasons.value
    .map((reason): ShownReason => ({
        ...reason,
        name: nameOf(reason.key),
        otherNames: reason.samePeptides.map(nameOf),
        parts: { species: partsOf(reason, "species"), family: partsOf(reason, "family") }
    }))
    .sort((a, b) => changeSize(b) - changeSize(a)));
</script>
