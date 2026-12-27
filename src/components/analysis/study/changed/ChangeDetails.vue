<template>
    <detail-columns class="change-details">
        <div>
            <h3>How large is it?</h3>
            <p>
                {{ shareText(change.main.averages[0]) }} → {{ shareText(change.main.averages[1]) }} of the protein of the
                family: {{ timesText(...change.main.averages, groups) }}.
            </p>
            <p>
                The test looks at the typical peptide, so that one large peptide cannot decide alone. The typical peptide
                is {{ sizeText(change.main.change) }}.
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
        <div v-if="change.others.length > 0">
            <h3>Other names for these proteins</h3>
            <ul>
                <li
                    v-for="other of change.others"
                    :key="other.annotation"
                >
                    {{ other.name }} <span>{{ functionCode(other) }}</span>
                </li>
            </ul>
        </div>
    </detail-columns>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ShownChange } from "@/components/analysis/study/changed/ShownChange";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import { isLargeChange } from "@/logic/processors/comparison/GroupComparison";
import { chanceText, correctionText, shareText, sizeText, timesText } from "@/logic/processors/study/ChangeWords";
import { functionCode } from "@/logic/processors/study/FunctionNames";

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

<style scoped>
.change-details ul {
    margin: 2px 0 0 !important;
    padding: 0 !important;
    list-style: none;
}

.change-details li {
    padding: 2px 0;
    font-size: 14px;
    line-height: 19px;
}

.change-details li span {
    color: var(--ui-text-muted);
    white-space: nowrap;
}
</style>
