<template>
    <study-page
        title="What changed?"
        :facts="facts"
    >
        <template #answer>
            <template v-if="!study.canTest">
                {{ TOO_SMALL_TEXT }}
            </template>
            <template v-else-if="proteins.length === 0">
                <strong>No clear changes.</strong> That does not mean that nothing changes. With few samples, or samples
                that differ a lot, most changes stay hidden.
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
                    :table="() => changesTable(changes, groups)"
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
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import UiCallout from "@/components/shared/UiCallout.vue";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import { TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { functionName, mainFunction } from "@/logic/processors/study/FunctionNames";
import { changeSize } from "@/logic/processors/study/StudyParts";
import { ANNOTATION_KINDS, changesPerFamily } from "@/logic/processors/study/ProteinChanges";
import type { AnnotationKind, Makers } from "@/logic/processors/study/ProteinChanges";
import { formatNumber, plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** Which functions there is more or less of, compared with the family that has them. */

const study = useStudyStore();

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
    .sort((a, b) => changeSize(b.main) - changeSize(a.main)));

const facts = computed((): StudyFact[] => {
    const up = proteins.value.filter(({ isMore }) => isMore).length;
    const large = proteins.value.filter(change => {
        const [first, second] = mainFunction(change, functions.definitionOf).averages;
        return Math.max(first, second) >= 2 * Math.min(first, second);
    }).length;
    return proteins.value.length === 0 ? [] : [
        { title: "Clear changes", value: formatNumber(proteins.value.length) },
        { title: "Go up", value: formatNumber(up), isMore: true },
        { title: "Go down", value: formatNumber(proteins.value.length - up), isMore: false },
        ...isLoading.value ? [] : [{ title: "2 times or more", value: formatNumber(large) }]
    ];
});

const families = computed(() =>
    changesPerFamily(proteins.value).map(changes => ({ ...changes, name: taxa.nameOf(changes.id) })));

const tests = computed(() => Object.fromEntries(
    ANNOTATION_KINDS.map(kind => [kind, study.comparison!.annotations[kind].length])
) as Record<AnnotationKind, number>);
</script>
