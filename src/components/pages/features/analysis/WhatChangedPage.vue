<template>
    <study-page title="What changed?">
        <template #answer>
            <template v-if="!study.canTest">
                The groups are too small to tell which changes are clear. That needs at least three samples in each group.
            </template>
            <template v-else-if="proteins.length === 0">
                <strong>No clear changes.</strong> That does not mean that nothing changes. With few samples, or samples
                that differ a lot, most changes stay hidden.
            </template>
            <template v-else>
                <strong>{{ plural(proteins.length, "clear change", "clear changes") }}: {{ directionText }}.</strong>
                {{ doubledText }} {{ namesText }}
            </template>
        </template>

        <ui-callout
            v-if="study.canTest && study.lacksPathways"
            type="warning"
        >
            <p>
                The pathways could not be loaded, so they are not in this comparison.
                <button
                    type="button"
                    class="ui-link"
                    @click="study.compare()"
                >
                    Try again
                </button>
            </p>
        </ui-callout>
        <template v-if="proteins.length > 0">
            <p
                v-if="isLoading"
                role="status"
            >
                Looking up the names…
            </p>
            <template v-else>
                <family-balance :families="families" />
                <changes-card
                    :changes="changes"
                    :tests="tests"
                    :groups="groups"
                    :save="save"
                />
            </template>
        </template>

        <template
            v-if="proteins.length > 0"
            #sure
        >
            A change here is a good lead, not a proof. Some of them did not really happen, and with few samples many real
            changes are missed. A name can also fit its proteins badly, so read it as a label.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import ChangesCard from "@/components/analysis/study/changed/ChangesCard.vue";
import { changesTable } from "@/components/analysis/study/changed/changesTable";
import FamilyBalance from "@/components/analysis/study/changed/FamilyBalance.vue";
import type { ShownChange, ShownMakers } from "@/components/analysis/study/changed/ShownChange";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import useCsvDownload, { tableFileName } from "@/composables/useCsvDownload";
import type { TableFormat } from "@/composables/useCsvDownload";
import { functionName, mainFunction } from "@/logic/processors/study/FunctionNames";
import { ANNOTATION_KINDS } from "@/logic/processors/study/ProteinChanges";
import type { AnnotationKind, Makers } from "@/logic/processors/study/ProteinChanges";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Which functions there is more or less of, compared with the family that has them. */

const study = useStudyStore();
const { download } = useCsvDownload();

const proteins = computed(() => study.comparison?.proteins ?? []);
const annotations = computed(() => proteins.value.flatMap(({ functions }) => functions));

const directionText = computed(() => {
    const up = proteins.value.filter(({ isMore }) => isMore).length;
    const down = proteins.value.length - up;
    if (up === 0 || down === 0) {
        return `${proteins.value.length === 1 ? "it goes" : "all go"} ${up > 0 ? "up" : "down"}`;
    }
    const goes = (count: number) => `${formatNumber(count)} ${count === 1 ? "goes" : "go"}`;
    return `${goes(up)} up and ${goes(down)} down`;
});

const taxa = useTaxonNames(() => [...new Set([
    ...proteins.value.map(({ family }) => family),
    ...annotations.value.flatMap(({ makers: { first, second } }) => [first, second])
])].filter(id => id !== undefined));
const functions = useFunctionNames(() => [...new Set(
    annotations.value.flatMap(({ annotation, mainEnzyme }) => mainEnzyme ? [annotation, mainEnzyme] : [annotation])
)]);
const isLoading = computed(() => taxa.isLoading.value || functions.isLoading.value);

const groups = computed((): [string, string] => [study.firstGroup!.name, study.secondGroup!.name]);
const nameOf = (annotation: string) => functionName(annotation, functions.definitionOf(annotation)?.name);

const makersOf = ({ first, second, isUnknown }: Makers): ShownMakers => {
    if (isUnknown) {
        return "unknown";
    }
    if (first !== undefined && first === second) {
        return [{ species: taxa.nameOf(first) }];
    }
    const known = [first, second].flatMap((id, i) =>
        id === undefined ? [] : [{ species: taxa.nameOf(id), group: groups.value[i] }]);
    return known.length > 0 ? known : "several";
};

const sizeOf = ({ main: { averages: [first, second] } }: ShownChange) => Math.abs(second - first);
const changes = computed(() => proteins.value
    .map((change): ShownChange => {
        const main = mainFunction(change, functions.definitionOf);
        return {
            ...change,
            main,
            name: nameOf(main.mainEnzyme ?? main.annotation),
            mostOf: main.mainEnzyme && nameOf(main.annotation),
            familyName: taxa.nameOf(change.family),
            others: change.functions
                .filter(other => other !== main)
                .map(other => ({ ...other, name: nameOf(other.annotation) })),
            makers: makersOf(main.makers)
        };
    })
    .sort((a, b) => sizeOf(b) - sizeOf(a)));

const doubledText = computed(() => {
    if (isLoading.value || changes.value.length < 2) {
        return "";
    }
    const doubled = changes.value.filter(({ main: { averages: [first, second] } }) =>
        Math.max(first, second) >= 2 * Math.min(first, second)).length;
    const count = doubled === 0 ? "None" : doubled === changes.value.length ? "All" : formatNumber(doubled);
    return `${count} of them ${doubled < 2 ? "is" : "are"} 2 times or more.`;
});

const namesText = computed(() => annotations.value.length === proteins.value.length ? ""
    : "One protein often has several names. "
    + `We put the ${formatNumber(annotations.value.length)} names for the same proteins together.`);

const families = computed(() => d3
    .rollups(
        proteins.value,
        all => ({ less: all.filter(({ isMore }) => !isMore).length, more: all.filter(({ isMore }) => isMore).length }),
        ({ family }) => family
    )
    .map(([id, counts]) => ({ id, name: taxa.nameOf(id), ...counts }))
    .sort((a, b) => b.less + b.more - a.less - a.more));

const tests = computed(() => Object.fromEntries(
    ANNOTATION_KINDS.map(kind => [kind, study.comparison!.annotations[kind].length])
) as Record<AnnotationKind, number>);

const save = (format: TableFormat) => download(
    changesTable(changes.value, groups.value), tableFileName("unipept_changes_table", format), format.separator
);
</script>
