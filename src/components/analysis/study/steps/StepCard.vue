<template>
    <report-card
        id="step"
        title="The chosen step"
        :result="name === enzyme.number ? name : `${name}, EC ${enzyme.number}`"
        aria-label="Chosen step"
        aria-live="polite"
    >
        <div class="step-card">
            <detail-columns>
                <div>
                    <h3>What it does</h3>
                    <p
                        v-for="conversion of conversions.slice(0, NAMED)"
                        :key="conversion"
                        class="step-card__conversion"
                    >
                        {{ conversion }}
                    </p>
                    <p v-if="conversions.length === 0">KEGG gives this enzyme no place in the pathway.</p>
                    <p
                        v-if="conversions.length > 1"
                        class="step-card__note"
                    >
                        <template v-if="conversions.length > NAMED">
                            and {{ plural(conversions.length - NAMED, "other step", "other steps") }}.
                        </template>
                        The picture shows this enzyme once, because we cannot see which of its steps it does.
                    </p>
                </div>
                <sample-details :shares="enzyme">
                    <share-change
                        :averages="enzyme.averages"
                        :change="enzyme.change"
                    />
                    <p class="step-card__note">
                        Part of the protein of all microbes, measured with
                        {{ plural(enzyme.peptides, "peptide", "peptides") }}.
                    </p>
                </sample-details>
                <div>
                    <h3>Who makes it</h3>
                    <share-list
                        :items="makers"
                        rest="that make less"
                    />
                </div>
                <step-families
                    :families="enzyme.inFamilies"
                    :tests="familyTests"
                    :groups="groups"
                    :family-name="familyName"
                />
                <chance-details
                    :change="enzyme.change"
                    :tests="plural(tested, 'enzyme', 'enzymes')"
                    :explain="marginChanceText"
                />
            </detail-columns>
        </div>
    </report-card>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import ChanceDetails from "@/components/analysis/study/ChanceDetails.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import SampleDetails from "@/components/analysis/study/SampleDetails.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import { isVisible } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import StepFamilies from "@/components/analysis/study/steps/StepFamilies.vue";
import { OTHER_COLOR } from "@/components/analysis/study/taxonColors";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { PathwayGraph } from "@/logic/processors/pathway/PathwayGraph";
import { marginChanceText, shortName } from "@/logic/processors/study/ChangeWords";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** More about the step that the user chose. */
const props = defineProps<{
    enzyme: ShownEnzyme;
    name: string;
    graph: PathwayGraph;
    kind: MicrobeKind;
    /** The colours of the species or families that have one. */
    colors: Map<NcbiId, string>;
    /** The name of a species or family. */
    microbeName: (id: NcbiId) => string;
    familyName: (family: NcbiId) => string;
}>();

const study = useStudyStore();

/** The number of places on the map that are named. */
const NAMED = 3;
const conversions = computed(() => {
    const namesOf = (ids: number[]) => ids.map(id => props.graph.substances.get(id)!.name).join(" + ");
    return [...new Set(props.graph.steps
        .filter(({ enzymes }) => enzymes.includes(props.enzyme.number))
        .map(({ substrates, products, isReversible }) =>
            `${namesOf(substrates)} ${isReversible ? "↔" : "→"} ${namesOf(products)}`))];
});

const makers = computed(() => {
    const { averages, species, families } = props.enzyme;
    const own = props.kind === "species" ? species : families;
    const unknown = averages.map((share, group) => share - d3.sum(own, maker => maker.averages[group])) as [number, number];
    const known = own.map(({ microbe, averages }) => ({
        id: microbe,
        name: shortName(props.microbeName(microbe)),
        isSpecies: props.kind === "species",
        color: props.colors.get(microbe) ?? OTHER_COLOR,
        averages
    }));
    const isRest = unknown.some((share, group) => isVisible(share, averages[group]));
    return d3.sort([
        ...known,
        ...isRest ? [{
            id: 0,
            name: `Unknown ${props.kind}`,
            isSpecies: false,
            color: OTHER_COLOR,
            averages: unknown.map((share, group) => isVisible(share, averages[group]) ? share : 0) as [number, number]
        }] : []
    ], maker => -Math.max(...maker.averages));
});

const groups = computed((): [string, string] => [study.firstGroup!.name, study.secondGroup!.name]);
const tested = computed(() => study.comparison!.enzymes.filter(({ change }) => change).length);
const familyTests = computed(() =>
    `${plural(study.comparison!.annotations.EC.length, "enzyme", "enzymes")} in the families`);
</script>

<style scoped>
.report-card {
    container-type: inline-size;
    scroll-margin: calc(var(--v-layout-top, 0px) + 16px) 0 16px;
}

.step-card {
    padding: 16px;
}

.step-card .step-card__note {
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}
</style>
