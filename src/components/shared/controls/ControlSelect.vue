<template>
    <div
        class="control-select-box"
        :style="width === undefined ? undefined : { '--control-width': `${width}px` }"
        :data-width="width"
    >
        <control-menu
            v-model="open"
            :menu-id="hasSearch ? undefined : listId"
            :menu-role="hasSearch ? 'dialog' : 'listbox'"
            :menu-label="ariaLabel"
            menu-class="ui-menu--choices"
            :close-on-content-click="false"
        >
            <template #activator="{ props: activator }">
                <button
                    ref="button"
                    type="button"
                    class="control-select ui-control ui-control--menu"
                    v-bind="activator"
                    :aria-haspopup="hasSearch ? 'dialog' : 'listbox'"
                    :aria-controls="listId"
                    :aria-label="ariaLabel && selected ? `${ariaLabel}, ${selected.title}` : ariaLabel"
                >
                    <span class="control-select__text">{{ selected?.title }}</span>
                    <v-icon
                        icon="mdi-unfold-more-horizontal"
                        size="18"
                        class="ui-control__toggle"
                    />
                </button>
            </template>

            <div
                v-if="hasSearch"
                class="control-select__search ui-sticky-head"
            >
                <control-text-field
                    v-model="search"
                    :placeholder="searchPlaceholder"
                    prepend-inner-icon="mdi-magnify"
                    single-line
                    role="searchbox"
                    :aria-label="`Search: ${ariaLabel}`"
                    :aria-controls="listId"
                    @keydown.enter.prevent="chooseFirst"
                />
            </div>
            <div
                :id="hasSearch ? listId : undefined"
                class="control-select__list"
                :role="hasSearch ? 'listbox' : undefined"
                :aria-label="hasSearch ? ariaLabel : undefined"
            >
                <template
                    v-for="(item, index) of shown"
                    :key="index"
                >
                    <div
                        v-if="item.type === 'subheader'"
                        class="ui-menu__heading"
                        role="presentation"
                    >
                        {{ item.title }}
                    </div>
                    <div
                        v-else-if="item.type === 'divider'"
                        class="ui-menu__divider"
                        role="separator"
                    />
                    <div
                        v-else
                        :class="['ui-menu__item', 'control-select__option', { 'ui-menu__item--current': item.value === model }]"
                        role="option"
                        :tabindex="item.disabled ? undefined : -1"
                        :aria-selected="item.value === model"
                        :aria-disabled="item.disabled || undefined"
                        @click="choose(item)"
                        @keydown.enter.prevent="choose(item)"
                        @keydown.space.prevent="choose(item)"
                    >
                        <span>
                            {{ item.title }}
                            <span
                                v-if="keywordOf(item)"
                                class="control-select__keyword"
                            >{{ keywordOf(item) }}</span>
                        </span>
                        <v-icon
                            v-if="item.value === model"
                            icon="mdi-check"
                            size="16"
                            class="control-select__check"
                        />
                    </div>
                </template>
                <p
                    v-if="hasSearch && shown.length === 0"
                    class="ui-menu__heading"
                >
                    Nothing matches “{{ search }}”.
                </p>
            </div>
        </control-menu>
    </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import { computed, ref, useId, useTemplateRef, watch } from "vue";
import ControlMenu from "@/components/shared/controls/ControlMenu.vue";
import ControlTextField from "@/components/shared/controls/ControlTextField.vue";
import { matchesFilter } from "@/logic/utils/SinglePeptideReport";

/** A choice of the select, a heading above a group of choices, or a line between groups. */
export type ControlSelectItem<V> =
    | {
        type?: "item", title: string, value: V, disabled?: boolean,
        /** What the search also finds it by. A choice that is found by one of these shows it below its title. */
        keywords?: string[]
    }
    | { type: "subheader", title: string }
    | { type: "divider" };

/**
 * A select of one value: a button with the chosen value that opens a menu, with the chosen value in the soft accent and a
 * check, as high as the other controls in its row. Enter and Space choose, and Escape closes the menu. A long list can
 * have a search field above it, where Enter takes the first choice that is left.
 */
const props = withDefaults(defineProps<{
    items: ControlSelectItem<T>[];
    ariaLabel?: string;
    /** The width in pixels. Without it, the select takes the width of its parent. */
    width?: number;
    /** Whether the menu has a search field when the list is long. */
    searchable?: boolean;
    searchPlaceholder?: string;
}>(), {
    ariaLabel: undefined,
    width: undefined,
    searchPlaceholder: "Search"
});

const model = defineModel<T>({ required: true });

const open = ref(false);
const listId = useId();
const button = useTemplateRef<HTMLButtonElement>("button");

/** A list with more choices than this does not fit in the menu. */
const LONG_LIST = 10;
type Choice = Extract<ControlSelectItem<T>, { value: T }>;
const isChoice = (item: ControlSelectItem<T>): item is Choice => item.type !== "subheader" && item.type !== "divider";
const hasSearch = computed(() => props.searchable && props.items.filter(isChoice).length > LONG_LIST);
const search = ref("");
watch(open, () => search.value = "");

/** The choices that match, each group with its heading when it has one of them. */
const shown = computed(() => {
    if (!hasSearch.value || !search.value.trim()) {
        return props.items;
    }
    const found = props.items.filter(item =>
        item.type === "subheader" || isChoice(item) && matchesFilter([item.title, ...item.keywords ?? []], search.value));
    return found.filter((item, i) => isChoice(item) || i + 1 < found.length && isChoice(found[i + 1]));
});

/** Why the search finds a choice of which the title does not match. */
const keywordOf = ({ title, keywords }: Choice) => search.value.trim() && !matchesFilter([title], search.value)
    ? keywords?.find(keyword => matchesFilter([keyword], search.value))
    : undefined;

const selected = computed(() => props.items.filter(isChoice).find(({ value }) => value === model.value));

const choose = (item: ControlSelectItem<T>) => {
    if (!isChoice(item) || item.disabled) {
        return;
    }
    model.value = item.value;
    open.value = false;
    button.value?.focus();
};

const chooseFirst = () => {
    const first = shown.value.filter(isChoice).find(({ disabled }) => !disabled);
    if (first) {
        choose(first);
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
    height: var(--ui-control-height);
    padding: 0 10px 0 12px;
    font: inherit;
    font-size: 14px;
    text-align: left;
    color: var(--ui-text);
    cursor: pointer;
}

.control-select:focus-visible {
    outline: 2px solid var(--ui-action);
    outline-offset: -1px;
}

.control-select__text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.control-select__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

/* The field stays above the list, which scrolls below it. */
.control-select__search {
    position: sticky;
    z-index: 1;
    top: -6px;
    flex: none;
    margin: -6px -6px 0;
    padding: 6px 6px 4px;
    background: var(--ui-surface);
}

.control-select__option {
    cursor: pointer;
}

.control-select__option[aria-disabled="true"] {
    cursor: default;
}

.control-select__keyword {
    display: block;
    font-size: 13px;
    color: var(--ui-text-muted);
}

.control-select__check {
    margin-left: auto;
}
</style>
