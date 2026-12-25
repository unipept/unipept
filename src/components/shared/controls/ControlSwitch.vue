<template>
    <div
        ref="root"
        class="control-switch-box"
    >
        <control-select
            v-if="collapsed"
            v-model="model"
            :items="choices"
            :aria-label="ariaLabel"
        />
        <v-btn-toggle
            v-else
            ref="toggle"
            v-model="model"
            class="control-switch"
            variant="text"
            divided
            mandatory
            role="group"
            :aria-label="ariaLabel"
        >
            <v-btn
                v-for="item of items"
                :key="item.value"
                :value="item.value"
                :aria-pressed="item.value === model"
                height="calc(var(--docs-control-height) - 2px)"
                :class="{ 'control-switch__empty': item.count === 0 }"
            >
                {{ item.title }}
                <b
                    v-if="item.count !== undefined"
                    class="control-switch__count"
                >{{ formatNumber(item.count) }}</b>
            </v-btn>
        </v-btn-toggle>
    </div>
</template>

<script setup lang="ts" generic="T extends string">
import { type ComponentPublicInstance, computed, nextTick, onMounted, onUpdated, useTemplateRef, watch } from "vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import { formatNumber } from "@/logic/utils/Formatting";
import "@/styles/docs.css";

/**
 * A compact switch between a few views: a row of bordered segments, the selected one in the soft accent. A segment
 * with a count of 0 is dimmed, but can be selected. Collapsed, the switch is a dropdown with the same choices, for a
 * row that has no room for all segments; the segments never wrap.
 *
 * The data-width attribute of the switch is the width of all segments in one row, also while it is collapsed, so that
 * a parent can choose between both without measuring the one that is shown.
 */
const props = defineProps<{
    items: { value: T, title: string, count?: number }[];
    collapsed?: boolean;
    ariaLabel?: string;
}>();

const model = defineModel<T>({ required: true });

const root = useTemplateRef<HTMLDivElement>("root");
const toggle = useTemplateRef<ComponentPublicInstance>("toggle");

const choices = computed(() => props.items.map(item => ({
    value: item.value,
    title: item.count === undefined ? item.title : `${item.title} (${formatNumber(item.count)})`
})));

const measure = () => {
    const segments = toggle.value?.$el as HTMLElement | undefined;
    if (root.value && segments) {
        // The scroll width leaves out the border of the segments.
        root.value.dataset.width = String(segments.scrollWidth + 2);
    }
};
onMounted(measure);
onUpdated(measure);

// The switch keeps the focus when it becomes a dropdown or the other way round.
watch(() => props.collapsed, async () => {
    if (!root.value?.contains(document.activeElement)) {
        return;
    }
    await nextTick();
    root.value?.querySelector<HTMLElement>(".control-select, .v-btn--active")?.focus();
}, { flush: "pre" });
</script>

<style scoped>
.control-switch {
    max-width: 100%;
    height: var(--docs-control-height);
    border: 1px solid var(--docs-border);
    border-radius: var(--docs-control-radius);
}

.control-switch .v-btn {
    padding: 0 12px;
    font-size: 13px;
    font-weight: 500;
    letter-spacing: normal;
    text-transform: none;
    color: var(--docs-text-muted);
}

.control-switch .v-btn:not(:last-child) {
    border-inline-end-color: var(--docs-border);
}

.control-switch .v-btn--active {
    background: var(--docs-selected);
    color: var(--docs-selected-text);
}

.control-switch .v-btn--active :deep(.v-btn__overlay) {
    opacity: 0;
}

.control-switch__empty {
    opacity: 0.6;
}

.control-switch__count {
    margin-left: 6px;
    font-variant-numeric: tabular-nums;
}
</style>
