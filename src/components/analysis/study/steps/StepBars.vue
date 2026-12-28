<template>
    <span class="step-bars">
        <span
            v-for="(bar, group) of bars"
            :key="group"
            class="step-bars__row"
        >
            <span class="step-bars__bar">
                <span
                    v-for="({ color, share }, i) of bar"
                    :key="i"
                    :style="{ width: `${100 * share / largest}%`, background: color }"
                />
            </span>
            {{ shareText(averages[group]) }}
        </span>
    </span>
</template>

<script setup lang="ts">
import type { BarPart } from "@/components/analysis/study/steps/ShownEnzyme";
import { shareText } from "@/logic/processors/study/ChangeWords";

/** How much there is of an enzyme: the upper bar for the first group, and the lower one for the second. */
defineProps<{
    bars: [BarPart[], BarPart[]];
    averages: [number, number];
    /** The share that has a bar of the full length. */
    largest: number;
}>();
</script>

<style scoped>
.step-bars {
    display: flex;
    flex-direction: column;
    gap: 1px;
}

.step-bars__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 46px;
    align-items: center;
    font-size: 12px;
    line-height: 14px;
    text-align: right;
    color: var(--ui-text-strong);
}

.step-bars__bar {
    display: flex;
    gap: 1px;
    height: 10px;
}

.step-bars__bar span {
    min-width: 1px;
}
</style>
