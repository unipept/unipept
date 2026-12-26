<template>
    <div
        class="control-select-box"
        :style="width === undefined ? undefined : { '--control-width': `${width}px` }"
        :data-width="width"
    >
        <control-menu
            v-model="open"
            :menu-id="listId"
            menu-role="listbox"
            :menu-label="ariaLabel"
            :close-on-content-click="false"
        >
            <template #activator="{ props: activator }">
                <button
                    ref="button"
                    type="button"
                    class="control-select docs-control docs-control--menu"
                    v-bind="activator"
                    aria-haspopup="listbox"
                    :aria-controls="listId"
                    :aria-label="ariaLabel && selected ? `${ariaLabel}, ${selected.title}` : ariaLabel"
                >
                    <span class="control-select__text">{{ selected?.title }}</span>
                    <v-icon
                        icon="mdi-unfold-more-horizontal"
                        size="18"
                        class="docs-control__toggle"
                    />
                </button>
            </template>

            <template
                v-for="(item, index) of items"
                :key="index"
            >
                <div
                    v-if="item.type === 'subheader'"
                    class="docs-menu__heading"
                    role="presentation"
                >
                    {{ item.title }}
                </div>
                <div
                    v-else-if="item.type === 'divider'"
                    class="docs-menu__divider"
                    role="separator"
                />
                <div
                    v-else
                    :class="['docs-menu__item', 'control-select__option', { 'docs-menu__item--current': item.value === model }]"
                    role="option"
                    :tabindex="item.disabled ? undefined : -1"
                    :aria-selected="item.value === model"
                    :aria-disabled="item.disabled || undefined"
                    @click="choose(item)"
                    @keydown.enter.prevent="choose(item)"
                    @keydown.space.prevent="choose(item)"
                >
                    <span>{{ item.title }}</span>
                    <v-icon
                        v-if="item.value === model"
                        icon="mdi-check"
                        size="16"
                        class="control-select__check"
                    />
                </div>
            </template>
        </control-menu>
    </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import { computed, ref, useId, useTemplateRef } from "vue";
import ControlMenu from "@/components/shared/controls/ControlMenu.vue";

/** A choice of the select, a heading above a group of choices, or a line between groups. */
export type ControlSelectItem<V> =
    | { type?: "item", title: string, value: V, disabled?: boolean }
    | { type: "subheader", title: string }
    | { type: "divider" };

/**
 * A select of one value: a button with the chosen value that opens a docs menu, with the chosen value in the soft
 * accent and a check, as high as the other controls in its row. Enter and Space choose, and Escape closes the menu.
 */
const props = defineProps<{
    items: ControlSelectItem<T>[];
    ariaLabel?: string;
    /** The width in pixels. Without it, the select takes the width of its parent. */
    width?: number;
}>();

const model = defineModel<T>({ required: true });

const open = ref(false);
const listId = useId();
const button = useTemplateRef<HTMLButtonElement>("button");

const selected = computed(() => props.items.find(item => item.type !== "subheader" && item.type !== "divider"
    && item.value === model.value) as { title: string } | undefined);

const choose = (item: ControlSelectItem<T>) => {
    if (item.type === "subheader" || item.type === "divider" || item.disabled) {
        return;
    }
    model.value = item.value;
    open.value = false;
    button.value?.focus();
};
</script>

<style scoped>
.control-select-box {
    width: var(--control-width, 100%);
    min-width: 0;
}

.control-select {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: var(--docs-control-height);
    padding: 0 10px 0 12px;
    font: inherit;
    font-size: 14px;
    text-align: left;
    color: var(--docs-text);
    cursor: pointer;
}

.control-select:focus-visible {
    outline: 2px solid var(--docs-action);
    outline-offset: -1px;
}

.control-select__text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.control-select__option {
    cursor: pointer;
}

.control-select__option[aria-disabled="true"] {
    cursor: default;
}

.control-select__check {
    margin-left: auto;
}
</style>
