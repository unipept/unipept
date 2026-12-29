<template>
    <v-select
        class="control-multi-select ui-field"
        density="compact"
        variant="outlined"
        menu-icon="mdi-unfold-more-horizontal"
        :menu-props="{ contentClass: ['ui-menu', 'control-multi-select__menu', menuClass], transition: 'ui-fade', offset: 6 }"
        multiple
        chips
        closable-chips
        hide-details
        @update:menu="findList"
    >
        <template #item="{ props: itemProps, internalItem }">
            <v-list-item
                v-bind="itemProps"
                role="option"
                :active="false"
                :class="['ui-menu__item', { 'ui-menu__item--current': isSelected(internalItem.value) }]"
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
import { nextTick, shallowRef, useAttrs, useId } from "vue";
import useScrollFade from "@/composables/useScrollFade";

/**
 * A select of several values, shown as chips, with the look of the other fields. Its menu is the same as that of
 * ControlSelect, with each chosen value in the soft accent and a check. Other attributes go to the Vuetify select.
 */
const attrs = useAttrs();

const isSelected = (value: unknown) => ([] as unknown[]).concat(attrs.modelValue ?? []).includes(value);

/** The menu is outside the component, so its list is found by a class that only this menu has. */
const menuClass = `menu-${useId()}`;
const list = shallowRef<HTMLElement | null>(null);
const findList = async (isOpen: boolean) => {
    await nextTick();
    list.value = isOpen ? document.querySelector(`.${menuClass} .v-list`) : null;
};
useScrollFade(list);
</script>

<style scoped>
.control-multi-select {
    --v-input-control-height: var(--ui-control-height);
}
</style>

<style>
/* The menu is outside the component, at the end of the page. Its list is part of the one surface of the menu. */
.control-multi-select__menu > .v-sheet,
.control-multi-select__menu .v-list {
    display: flex;
    flex-direction: column;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
}

.control-multi-select__menu .v-list {
    gap: 2px;
    padding: 6px;
}

/* The grid of a list item keeps its parts in place. */
.control-multi-select__menu .ui-menu__item {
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
