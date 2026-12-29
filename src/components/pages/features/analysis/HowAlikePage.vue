<template>
    <study-page
        title="How alike are the samples?"
        :facts="facts"
    >
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="pairs">
                {{ groupsText(allPairs) }}
            </template>
            <template v-else>We know too few of the microbes to compare the samples.</template>
        </template>

        <pathways-missing />
        <template v-if="differences && pairs">
            <pairs-card
                v-model:by="by"
                :pairs="pairs"
                :has-pathways="all.species !== undefined && all.pathways !== undefined"
            />
            <explained-card
                v-if="study.canTest"
                :differences="differences"
                :by="by"
            />
            <pair-table
                :distances="differences.distances"
                :by="by"
            />
        </template>

        <template
            v-if="pairs && study.canTest"
            #sure
        >
            This is one test of all samples together for the species, and one for the pathways. A test says whether the groups
            differ, not how: for that, see the other pages. With few samples in each group, it misses small differences.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ExplainedCard from "@/components/analysis/study/alike/ExplainedCard.vue";
import PairsCard from "@/components/analysis/study/alike/PairsCard.vue";
import PairTable from "@/components/analysis/study/alike/PairTable.vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import type { StudyFact } from "@/components/analysis/study/StudyFacts.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { groupsText, shareText, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { pairsOfStudy } from "@/logic/processors/study/SampleDifferences";
import type { StudyDifferences } from "@/logic/processors/study/SampleDifferences";
import useStudyStore from "@/store/StudyStore";

/** Whether the samples of the two groups differ more than those within a group. */

const study = useStudyStore();

const all = computed(() => study.comparison?.differences ?? {});
const choice = ref<keyof StudyDifferences>("species");
/** What the user chose, when it is known. */
const by = computed({
    get: () => all.value[choice.value] ? choice.value : all.value.species ? "species" : "pathways",
    set: value => choice.value = value
});
const differences = computed(() => all.value[by.value]);
const allPairs = computed(() => pairsOfStudy(all.value, study.firstSamples.length));
const pairs = computed(() => allPairs.value[by.value]);
const facts = computed(() => (["species", "pathways"] as const).flatMap((kind): StudyFact[] => {
    const { different, same } = allPairs.value[kind] ?? {};
    return different && same ? [{
        title: `Difference in ${kind}`,
        value: shareText(different.middle),
        note: `between the groups, ${shareText(same.middle)} within a group`
    }] : [];
}));
</script>
