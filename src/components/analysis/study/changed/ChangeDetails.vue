<template>
    <detail-columns>
        <div>
            <h3>How large is it?</h3>
            <p>
                {{ shareText(change.main.averages[0]) }} → {{ shareText(change.main.averages[1]) }} of the protein of the
                family: {{ timesText(...change.main.averages, groups) }}.
            </p>
            <p>
                The test looks at the typical one of the {{ plural(change.peptides, "peptide", "peptides") }}, so that one
                large peptide cannot decide alone. The typical peptide is {{ sizeText(change.main.change) }}.
            </p>
            <p v-if="change.mostOf">Nearly all of the pathway {{ change.mostOf }} is this one enzyme here.</p>
        </div>
        <div>
            <h3>Can it be chance?</h3>
            <p>{{ chanceText(change.main.pValue) }}</p>
            <p>{{ correctionText(tests, change.main.correctedPValue) }}</p>
            <p v-if="familyChanges">
                The whole family is {{ sizeText(change.main.familyChange) }} too. A change inside such a family is less
                certain.
            </p>
        </div>
        <other-names
            v-if="change.others.length > 0"
            title="Other names for these proteins"
            :names="change.others.map(other => ({ name: other.name, code: functionCode(other) }))"
        />
    </detail-columns>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ShownChange } from "@/components/analysis/study/changed/ShownChange";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import OtherNames from "@/components/analysis/study/OtherNames.vue";
import { isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import { chanceText, correctionText, shareText, sizeText, timesText } from "@/logic/processors/study/ChangeWords";
import { functionCode } from "@/logic/processors/study/FunctionNames";
import { plural } from "@/logic/utils/Formatting";

/** More about one change: its size, the test, and the other names. */
const props = defineProps<{
    change: ShownChange;
    /** What was tested together with it, for example "125 pathways in the families". */
    tests: string;
    /** The names of both groups. */
    groups: [string, string];
}>();

const familyChanges = computed(() => isLargeChange(props.change.main.familyChange));
</script>
