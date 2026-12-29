<template>
    <report-card
        id="step"
        title="Chosen step"
        result="Choose a step here, or in the picture"
        aria-labelledby="step"
        aria-live="polite"
    >
        <template #actions>
            <control-select
                v-if="choices.length > 1"
                key="step"
                v-model="chosen"
                :items="choices"
                :width="340"
                searchable
                aria-label="Step"
            />
            <table-download
                key="table"
                :table="() => stepMakersTable(enzyme, microbeName, study)"
                :name="`${enzyme.number}_makers`"
            />
        </template>

        <div class="step-card">
            <p class="step-card__name">
                {{ name }}
                <span
                    v-if="name !== enzyme.number"
                    class="step-card__number"
                >{{ enzyme.number }}</span>
            </p>

            <section>
                <h3>What does it do?</h3>
                <div>
                    <p
                        v-for="{ substrates, products, isReversible } of conversions.slice(0, NAMED)"
                        :key="[...substrates, 0, ...products].join(' ')"
                        class="step-card__conversion"
                    >
                        <template
                            v-for="(side, i) of [substrates, products]"
                            :key="i"
                        >
                            <span
                                v-if="i === 1"
                                class="step-card__arrow"
                            >{{ isReversible ? " ↔ " : " → " }}</span>
                            <template
                                v-for="(substance, j) of side"
                                :key="j"
                            >
                                <template v-if="j > 0">{{ " + " }}</template>
                                <span class="step-card__substance">{{ substance }}</span>
                            </template>
                        </template>
                    </p>
                    <p v-if="conversions.length === 0 && isOnMap">
                        KEGG shows its place in this pathway, but gives the substances around it no name.
                    </p>
                    <p v-else-if="conversions.length === 0">KEGG gives this enzyme no place between two substances in this pathway.</p>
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
            </section>

            <section>
                <h3>Does it change?</h3>
                <div>
                    <p class="step-card__answer">
                        <step-badge
                            v-for="direction of enzyme.directions"
                            :key="direction"
                            :more="direction === 'more'"
                        />
                        <step-badge
                            v-if="enzyme.seems"
                            :more="enzyme.seems === 'more'"
                            unsure
                        />
                        {{ stepAnswer(enzyme, study.canTest) }}
                    </p>
                    <p>
                        <strong>{{ enzyme.averages.map(shareText).join(" → ") }}</strong> of the protein of all microbes:
                        {{ timesText(...enzyme.averages, [study.firstGroup!.name, study.secondGroup!.name]) }}.
                    </p>
                    <div class="step-card__samples">
                        <share-strip
                            :first="enzyme.first"
                            :second="enzyme.second"
                        />
                        <card-legend groups />
                    </div>
                    <p class="step-card__note">
                        Measured with {{ plural(enzyme.peptides, "peptide", "peptides") }}.
                        <template v-if="enzyme.change">
                            We test whether it changes more than {{ TESTED_TIMES }} times. A high p-value means that we
                            cannot show that it does. Here it is {{ pValueText(enzyme.change.pValue) }}, and
                            {{ pValueText(enzyme.change.correctedPValue) }} after the correction for
                            {{ plural(tested, "enzyme", "enzymes") }}. A clear change has at most {{ ERROR_RATE }}.
                        </template>
                    </p>
                </div>
            </section>

            <section>
                <h3>Who makes it?</h3>
                <div>
                    <step-makers
                        :enzyme="enzyme"
                        :kind="kind"
                        :colors="colors"
                        :name-of="microbeName"
                        :family-of="familyOf"
                        :left-out="leftOut"
                    />
                    <p class="step-card__note">
                        “Part of the family itself” changes only when the family itself makes more or less of it, and not when there is
                        more or less of the family.
                    </p>
                </div>
            </section>
        </div>
    </report-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import { stepAnswer } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import StepBadge from "@/components/analysis/study/steps/StepBadge.vue";
import StepMakers from "@/components/analysis/study/steps/StepMakers.vue";
import { stepMakersTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import type { ControlSelectItem } from "@/components/shared/controls/ControlSelect.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { ERROR_RATE } from "@/logic/processors/comparison/GroupComparison";
import type { PathwayGraph } from "@/logic/processors/pathway/PathwayGraph";
import { pValueText, shareText, timesText } from "@/logic/processors/study/ChangeWords";
import { TESTED_TIMES } from "@/logic/processors/study/FunctionShares";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** More about the step that the user chose: what it does, whether it changes, and who makes it. */
const props = defineProps<{
    enzyme: ShownEnzyme;
    /** All steps of the pathway that are seen, to choose from. */
    steps: ShownEnzyme[];
    graph: PathwayGraph;
    kind: MicrobeKind;
    /** The colours of the species or families that have one. */
    colors: Map<NcbiId, string>;
    /** The name of an enzyme. */
    nameOf: (enzyme: string) => string;
    /** The name of a species or family. */
    microbeName: (id: NcbiId) => string;
    /** The family of a species, or 0. */
    familyOf: (species: NcbiId) => NcbiId;
}>();

const emit = defineEmits<{
    /** The user chooses the enzyme with this number. */
    choose: [enzyme: string];
}>();

const study = useStudyStore();

const name = computed(() => props.nameOf(props.enzyme.number));
const chosen = computed({ get: () => props.enzyme.number, set: number => emit("choose", number) });
const choices = computed(() => {
    const groups: [title: string, isInGroup: (step: ShownEnzyme) => boolean][] = [
        ["Clearly changed", ({ isClear }) => isClear],
        ["Seems to change", ({ seems }) => seems !== undefined],
        ["No clear change", ({ isClear, seems }) => !isClear && !seems]
    ];
    return groups.flatMap(([title, isInGroup]): ControlSelectItem<string>[] => {
        const own = props.steps.filter(isInGroup).map(({ number }) => {
            const name = props.nameOf(number);
            return { value: number, title: name === number ? name : `${name}, ${number}` };
        });
        return own.length > 0 ? [{ type: "subheader", title }, ...own] : [];
    });
});

/** The number of places on the map that are named. */
const NAMED = 3;
const places = computed(() => props.graph.steps.filter(({ enzymes }) => enzymes.includes(props.enzyme.number)));
const isOnMap = computed(() => places.value.length > 0);
/** From which substances to which others, for the places where at least one of them has a name. */
const conversions = computed(() => {
    const nameOf = (id: number) => props.graph.substances.get(id)!.name;
    const all = places.value
        .filter(({ substrates, products }) => [...substrates, ...products].some(nameOf))
        .map(({ substrates, products, isReversible }) => {
            const [from, to] = [substrates, products].map(ids => ids.map(id => nameOf(id) || "unnamed substance"));
            return { substrates: from, products: to, isReversible };
        });
    return [...new Map(all.map(one => [JSON.stringify(one), one])).values()];
});

const leftOut = computed(() => new Set(study.comparison?.familiesLeftOut.map(({ family }) => family)));
const tested = computed(() => study.comparison!.enzymes.filter(({ change }) => change).length);
</script>

<style scoped>
.report-card {
    container-type: inline-size;
    scroll-margin: calc(var(--v-layout-top, 0px) + 16px) 0 16px;
}

.step-card p {
    margin: 0 !important;
    font-size: 15px;
    line-height: 22px;
    text-wrap: pretty;
}

.step-card .step-card__name {
    padding: 14px 16px;
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
}

/* As in the picture. */
.step-card__number {
    margin-left: 6px;
    font-family: "Roboto Mono", monospace;
    font-size: 14px;
    font-weight: 400;
    color: var(--ui-link);
}

/* The questions are on the left, with their answers next to them. */
.step-card section {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 4px 20px;
    margin: 0 16px;
    padding: 14px 0;
    border-top: 1px solid var(--ui-border);
}

.step-card h3 {
    font-size: 14px;
    font-weight: 500;
    line-height: 22px;
    color: var(--ui-text-muted);
}

.step-card__conversion {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
}

.step-card__conversion + .step-card__conversion {
    margin-top: 8px !important;
}

.step-card__substance {
    padding: 3px 12px;
    border-radius: 15px;
    background: var(--ui-surface-hover);
    font-size: 14px;
    font-weight: 500;
    color: var(--ui-text-strong);
}

.step-card__arrow {
    font-size: 18px;
}

.step-card .step-card__answer {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px !important;
    font-size: 17px;
    font-weight: 600;
    color: var(--ui-text-strong);
}

.step-card strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}

.step-card__samples {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 28px;
    margin: 12px 0 8px;
}

.step-card__samples .share-strip {
    flex: 1 1 240px;
}

.step-card__samples .card-legend {
    padding: 0;
}

.step-card .step-card__note {
    margin-top: 6px !important;
    font-size: 13px;
    line-height: 19px;
    color: var(--ui-text-muted);
}

@container (max-width: 600px) {
    .step-card section {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
