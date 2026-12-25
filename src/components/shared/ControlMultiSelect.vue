<template>
    <v-select
        class="control-multi-select docs-field"
        density="compact"
        variant="outlined"
        menu-icon="mdi-unfold-more-horizontal"
        :menu-props="{ contentClass: 'docs-menu control-multi-select__menu', transition: 'docs-fade', offset: 6 }"
        multiple
        chips
        closable-chips
        hide-details
    >
        <template #item="{ props: itemProps, internalItem }">
            <v-list-item
                v-bind="itemProps"
                role="option"
                :active="false"
                :class="['docs-menu__item', { 'docs-menu__item--current': isSelected(internalItem.value) }]"
            >
                <template #append>
                    <v-icon
                        v-if="isSelected(internalItem.value)"
                        icon="mdi-check"
                        size="16"
                    />
                </template>
            </v-list-item>
        </template>
    </v-select>
</template>

<script setup lang="ts">
import { useAttrs } from "vue";
import "@/styles/docs.css";

/**
 * A select of several values, shown as chips, with the look of the docs fields. Its menu is a docs menu, as that of
 * ControlSelect, with each chosen value in the soft accent and a check. Other attributes go to the Vuetify select.
 */
const attrs = useAttrs();

const isSelected = (value: unknown) => ([] as unknown[]).concat(attrs.modelValue ?? []).includes(value);
</script>

<style scoped>
.control-multi-select {
    --v-input-control-height: var(--docs-control-height);
}
</style>

<style>
/* The menu is outside the component, at the end of the page. Its list is part of the one surface of the menu. */
.control-multi-select__menu > .v-sheet,
.control-multi-select__menu .v-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
}

/* The grid of a list item keeps its parts in place. */
.control-multi-select__menu .docs-menu__item {
    display: grid;
    min-height: 0;
}

.control-multi-select__menu .v-list-item__overlay {
    display: none;
}

.control-multi-select__menu .v-list-item-title {
    font-size: inherit;
    font-weight: inherit;
    line-height: 21px;
    letter-spacing: normal;
}
</style>
