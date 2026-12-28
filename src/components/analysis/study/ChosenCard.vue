<template>
    <section
        ref="root"
        class="chosen-card"
        :aria-label="label"
        aria-live="polite"
    >
        <div>
            <p class="ui-label">{{ kind }}</p>
            <h2 :class="{ 'chosen-card__species': kind === 'species' }">{{ name }}</h2>
            <slot name="about" />
        </div>

        <div class="chosen-card__amount">
            <share-strip
                :first="shares.first"
                :second="shares.second"
            />
            <share-change
                :averages="shares.averages"
                :change="change"
            >
                <template #before>of all microbes, </template>
            </share-change>
        </div>

        <slot />

        <div class="chosen-card__chance">
            <h3>Can it be chance?</h3>
            <template v-if="change">
                <p>{{ explain(change.pValue) }}</p>
                <p>{{ correctionText(tests, change.correctedPValue) }}</p>
                <p v-if="!change.isClear && change.correctedPValue <= 0.05">
                    It is not clear, because it is less than 1.5 times more or less.
                </p>
            </template>
            <p v-else-if="study.canTest">There is too little of it in both groups to tell.</p>
            <p v-else>We cannot tell. That needs at least three samples in each group.</p>
        </div>
    </section>
</template>

<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from "vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import ShareStrip from "@/components/analysis/study/ShareStrip.vue";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { chanceText, correctionText } from "@/logic/processors/study/ChangeWords";
import type { SampleShares } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** More about what the user chose in the cards of a page: its share in every sample, and whether it changes clearly. */
const props = withDefaults(defineProps<{
    /** The label above the name, such as "species". A species is in italics. */
    kind: string;
    name: string;
    shares: SampleShares;
    /** The result of the test. Not there when there is too little of it, or when the groups are too small. */
    change?: Omit<AmountChange<unknown>, "key">;
    /** What was tested together with it, for example "4 species". */
    tests: string;
    label: string;
    /** Says in words what the p-value means. */
    explain?: (pValue: number) => string;
}>(), {
    change: undefined,
    explain: chanceText
});

const study = useStudyStore();

const root = useTemplateRef("root");
watch(() => props.name, async () => {
    await nextTick();
    // On a narrow screen it is below the tables
    root.value?.scrollIntoView({ block: "nearest" });
});
</script>

<style scoped>
.chosen-card {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 14px 16px 16px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
    scroll-margin: calc(var(--v-layout-top, 0px) + 16px) 0 16px;
}

.chosen-card h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.chosen-card .chosen-card__species {
    font-style: italic;
}

.chosen-card__amount {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.chosen-card__amount :deep(.share-change__shares) {
    font-size: 18px;
    font-weight: 600;
    line-height: 26px;
}

.chosen-card__amount :deep(.share-change__words) {
    font-size: 14px;
    line-height: 20px;
}

.chosen-card :deep(p) {
    margin: 0 !important;
    font-size: 14px;
    line-height: 21px;
    text-wrap: pretty;
}

.chosen-card .ui-label {
    font-size: 12px;
    line-height: 18px;
}

.chosen-card :deep(h3) {
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    color: var(--ui-text-strong);
}

.chosen-card__chance {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px 12px;
    border-radius: 6px;
    background: var(--ui-surface-hover);
}

.chosen-card__chance p {
    font-size: 13px;
    line-height: 19px;
}
</style>
