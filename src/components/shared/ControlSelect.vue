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

            <div
                ref="list"
                class="control-select__list"
                @keydown="move"
            >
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
            </div>
        </control-menu>
    </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";
import ControlMenu from "@/components/shared/ControlMenu.vue";

/** A choice of the select, a heading above a group of choices, or a line between groups. */
export type ControlSelectItem<V> =
    | { type?: "item", title: string, value: V, disabled?: boolean }
    | { type: "subheader", title: string }
    | { type: "divider" };

/**
 * A select of one value: a button with the chosen value that opens a docs menu, with the chosen value in the soft
 * accent and a check, as high as the other controls in its row. The arrow keys, Home and End move through the choices,
 * Enter and Space choose, and Escape closes the menu.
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
const list = useTemplateRef<HTMLDivElement>("list");

const selected = computed(() => props.items.find(item => item.type !== "subheader" && item.type !== "divider"
    && item.value === model.value) as { title: string } | undefined);

const options = () => [...(list.value?.querySelectorAll<HTMLElement>(".control-select__option:not([aria-disabled])") ?? [])];

// The menu opens on the chosen value, so that the arrow keys start there.
watch(open, async isOpen => {
    if (isOpen) {
        await nextTick();
        (list.value?.querySelector<HTMLElement>("[aria-selected=true]") ?? options()[0])?.focus({ preventScroll: true });
    }
});

const choose = (item: ControlSelectItem<T>) => {
    if (item.type === "subheader" || item.type === "divider" || item.disabled) {
        return;
    }
    model.value = item.value;
    open.value = false;
    button.value?.focus();
};

const move = (event: KeyboardEvent) => {
    const all = options();
    const index = all.indexOf(document.activeElement as HTMLElement);
    const next = {
        ArrowDown: Math.min(index + 1, all.length - 1),
        ArrowUp: Math.max(index - 1, 0),
        Home: 0,
        End: all.length - 1
    }[event.key];
    if (next !== undefined) {
        event.preventDefault();
        all[next]?.focus();
    } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        (document.activeElement as HTMLElement | null)?.click();
    } else if (event.key === "Tab") {
        open.value = false;
    }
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
    outline: 2px solid rgb(var(--v-theme-secondary));
    outline-offset: -1px;
}

.control-select__text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.control-select__list {
    display: contents;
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
