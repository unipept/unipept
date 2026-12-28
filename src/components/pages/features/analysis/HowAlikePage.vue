<template>
    <study-page title="How alike are the samples?">
        <template #answer>
            <template v-if="!study.canTest">{{ TOO_SMALL_TEXT }}</template>
            <template v-else-if="pairs">
                Samples of different groups differ <strong>{{ percentText(pairs.different.middle) }}</strong> in {{ by }},
                samples of the same group <strong>{{ percentText(pairs.same.middle) }}</strong>.
                {{ pairs.isClear
                    ? "The groups differ more than the samples within a group."
                    : "That can be chance: we cannot tell whether the groups differ." }}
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
                :differences="differences"
                :by="by"
            />
            <pair-table
                :distances="differences.distances"
                :by="by"
            />
        </template>

        <template
            v-if="pairs"
            #sure
        >
            This is one test of all samples together. It says whether the groups differ, not how: for that, see the other
            pages. With few samples in each group, it misses small differences.
        </template>
    </study-page>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ExplainedCard from "@/components/analysis/study/alike/ExplainedCard.vue";
import PairsCard from "@/components/analysis/study/alike/PairsCard.vue";
import PairTable from "@/components/analysis/study/alike/PairTable.vue";
import PathwaysMissing from "@/components/analysis/study/PathwaysMissing.vue";
import StudyPage from "@/components/analysis/study/StudyPage.vue";
import { percentText, TOO_SMALL_TEXT } from "@/logic/processors/study/ChangeWords";
import { pairsOfSamples } from "@/logic/processors/study/SampleDifferences";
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
const pairs = computed(() => differences.value && pairsOfSamples(differences.value, study.firstSamples.length));
</script>
