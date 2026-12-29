<template>
    <detail-columns>
        <detail-block
            title="How large is it?"
            :facts="facts"
        >
            <template #answer>
                <change-mark :more="change.main.change > 0" />
                {{ timesText(...change.main.averages, groups) }}
            </template>
            <template
                v-if="change.mostOf"
                #note
            >
                Nearly all of the pathway {{ change.mostOf }} ({{ functionCode(change.main) }}) is this one enzyme here.
            </template>
        </detail-block>
        <chance-details
            :change="change.main"
            :tests="tests"
            typical="peptide"
        >
            <template v-if="familyChanges">
                The whole family is {{ sizeText(change.main.familyChange) }} too. A change inside such a family is less
                certain.
            </template>
        </chance-details>
        <other-names
            v-if="change.others.length > 0"
            title="Other names for these proteins"
            :names="change.others.map(other => ({ name: other.name, code: functionCode(other) }))"
        />
    </detail-columns>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChanceDetails from "@/components/analysis/study/ChanceDetails.vue";
import type { ShownChange } from "@/components/analysis/study/changed/ShownChange";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import OtherNames from "@/components/analysis/study/OtherNames.vue";
import { isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import { shareText, sizeText, timesText } from "@/logic/processors/study/ChangeWords";
import { functionCode } from "@/logic/processors/study/FunctionNames";
import { formatNumber } from "@/logic/utils/Formatting";

/** More about one change: its size, the test, and the other names. */
const props = defineProps<{
    change: ShownChange;
    /** What was tested together with it, for example "125 pathways in the families". */
    tests: string;
    /** The names of both groups. */
    groups: [string, string];
}>();

const facts = computed(() => {
    const { main, familyName } = props.change;
    return [
        ...props.groups.map((group, i) => ({ name: `Part of ${familyName} in ${group}`, value: shareText(main.averages[i]) })),
        { name: "The typical peptide", value: sizeText(main.change) },
        { name: "Peptides", value: formatNumber(main.allPeptides) }
    ];
});
const familyChanges = computed(() => isLargeChange(props.change.main.familyChange));
</script>
