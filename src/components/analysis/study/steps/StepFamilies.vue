<template>
    <div class="step-families">
        <div class="step-families__head">
            <h3>Within a family</h3>
            <details-toggle
                v-if="families.length > 0"
                :open="showsPValues"
                label="p-values"
                @click="showsPValues = !showsPValues"
            />
        </div>
        <template v-if="families.length > 0">
            <ul>
                <li
                    v-for="{ family, averages, change, isClear, pValue, correctedPValue } of families"
                    :key="family"
                >
                    <span class="step-families__shares">
                        <span>{{ familyName(family) }}</span>
                        <span>{{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}</span>
                    </span>
                    <span :class="['step-families__change', { 'step-families__change--clear': isClear }]">
                        <change-mark
                            v-if="isClear"
                            :more="change > 0"
                        />
                        {{ timesText(...averages, groups) }}, {{ verdictText({ isClear }) }}
                    </span>
                    <span
                        v-if="showsPValues"
                        class="step-families__note"
                    >
                        Typical peptide {{ sizeText(change) }}, {{ pValueText(pValue) }}, corrected
                        {{ pValueText(correctedPValue) }}
                    </span>
                </li>
            </ul>
            <p class="step-families__note">
                Part of all protein of that family.
                <template v-if="showsPValues">
                    The test looks at the typical peptide, so that one large peptide cannot decide alone. We tested
                    {{ tests }} at once, and the corrected p-value takes that into account. Clear means at most 0.05, and at
                    least 1.5 times more or less.
                </template>
            </p>
        </template>
        <p v-else>There are too few peptides to test this in a family.</p>
    </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import DetailsToggle from "@/components/analysis/study/DetailsToggle.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { pValueText, shareText, sizeText, timesText, verdictText } from "@/logic/processors/study/ChangeWords";
import type { EnzymeOfFamily } from "@/logic/processors/study/EnzymeShares";

/** How an enzyme changes within each family that makes it, compared with the rest of the family. */
defineProps<{
    families: EnzymeOfFamily[];
    /** What was tested together, for example "462 enzymes in the families". */
    tests: string;
    /** The names of both groups. */
    groups: [string, string];
    familyName: (family: NcbiId) => string;
}>();

const showsPValues = ref(false);
</script>

<style scoped>
.step-families__head,
.step-families__shares {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
}

.step-families__head {
    align-items: center;
}

.step-families__head .details-toggle {
    margin: -4px 0;
}

.step-families ul {
    margin: 6px 0 0;
    padding: 0 !important;
    list-style: none;
}

.step-families li {
    padding: 6px 0;
    border-top: 1px solid var(--ui-border);
    font-size: 14px;
    line-height: 19px;
}

.step-families__shares > :last-child {
    flex: none;
    white-space: nowrap;
    color: var(--ui-text-strong);
}

.step-families__change {
    display: flex;
    align-items: center;
    gap: 7px;
}

.step-families__change--clear {
    font-weight: 600;
    color: var(--ui-text-strong);
}

.step-families .step-families__note {
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}
</style>
