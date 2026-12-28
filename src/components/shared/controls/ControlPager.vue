<template>
    <div
        ref="pager"
        class="control-pager"
    >
        <span class="control-pager__range">
            {{ formatNumber(first) }}–{{ formatNumber(last) }} of {{ formatNumber(total) }}{{ rows ? ` ${rows}` : "" }}
        </span>
        <control-icon-button
            icon="mdi-chevron-left"
            :label="`Previous ${rows ?? 'page'}`"
            :disabled="page <= 1"
            @click="turn(-1)"
        />
        <control-icon-button
            icon="mdi-chevron-right"
            :label="`Next ${rows ?? 'page'}`"
            :disabled="last >= total"
            @click="turn(1)"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from "vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import { formatNumber } from "@/logic/utils/Formatting";

/** The range of the rows on the page, for example "1–5 of 12 species", and buttons to the previous and the next page. */
const props = defineProps<{
    /** The number of rows. */
    total: number;
    /** The number of rows on a page. */
    size: number;
    /** What the rows are, for example "species". */
    rows?: string;
}>();

/** The page, from 1. */
const page = defineModel<number>({ required: true });

const first = computed(() => (page.value - 1) * props.size + 1);
const last = computed(() => Math.min(page.value * props.size, props.total));

const pager = useTemplateRef<HTMLDivElement>("pager");

/** On the first and the last page, the focus goes from the button that is disabled then to the other one. */
const turn = async (step: 1 | -1) => {
    page.value += step;
    await nextTick();
    if (step === 1 ? last.value >= props.total : page.value <= 1) {
        pager.value?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    }
};
</script>

<style scoped>
.control-pager {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    font-size: 13px;
    color: var(--ui-text-muted);
}

.control-pager__range {
    margin-right: 4px;
    font-variant-numeric: tabular-nums;
}
</style>
