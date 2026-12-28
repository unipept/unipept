<template>
    <section class="detail-block">
        <h3>{{ title }}</h3>
        <p
            v-if="$slots.answer"
            class="detail-block__answer"
        >
            <slot name="answer" />
        </p>
        <slot />
        <dl v-if="facts.length > 0">
            <div
                v-for="{ name, value } of facts"
                :key="name"
            >
                <dt>{{ name }}</dt>
                <dd>{{ value }}</dd>
            </div>
        </dl>
        <p
            v-if="$slots.note"
            class="detail-block__note"
        >
            <slot name="note" />
        </p>
    </section>
</template>

<script setup lang="ts">
import type { Fact } from "@/logic/processors/study/ChangeWords";

/**
 * One part of the details, which answers one question: the answer is large, the numbers behind it are in a list, and
 * what the reader must know about them is small, at the end.
 */
withDefaults(defineProps<{
    title: string;
    facts?: Fact[];
}>(), {
    facts: () => []
});

defineSlots<{
    default?: () => unknown;
    /** The answer in a few words, or the most important number. */
    answer?: () => unknown;
    note?: () => unknown;
}>();
</script>

<style scoped>
.detail-block {
    display: flex;
    flex-direction: column;
    padding: 12px 14px;
    border: 1px solid var(--ui-border);
    border-radius: 6px;
    background: var(--ui-surface);
}

.detail-block h3 {
    font-size: 13px;
    font-weight: 500;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.detail-block__answer {
    margin: 2px 0 0 !important;
    font-size: 16px;
    font-weight: 600;
    line-height: 22px;
    color: var(--ui-text-strong);
    text-wrap: pretty;
}

.detail-block > :slotted(p) {
    margin: 4px 0 0 !important;
    font-size: 14px;
    line-height: 20px;
    text-wrap: pretty;
}

.detail-block dl {
    margin: 8px 0 0;
}

.detail-block dl > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
    padding: 5px 0;
    border-top: 1px solid var(--ui-border);
    font-size: 14px;
    line-height: 19px;
}

.detail-block dd {
    margin: 0;
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--ui-text-strong);
}

/* At the bottom, also when the block next to it is higher. */
.detail-block__note {
    margin: auto 0 0 !important;
    padding-top: 8px;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
    text-wrap: pretty;
}
</style>
