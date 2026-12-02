<template>
    <!-- One element, a control of a row as an icon button, which holds the button, the menu and the announcement -->
    <div class="control-download-menu control-icon-button">
        <control-menu
            v-model="open"
            menu-role="menu"
            :menu-id="menuId"
            :menu-label="label"
            menu-class="control-download-menu__list"
            location="bottom end"
            :offset="6"
            :attach="attach"
            @update:model-value="opened"
        >
            <template #activator="{ props: activator }">
                <control-icon-button
                    v-bind="activator"
                    :icon="icon"
                    :label="error || label"
                    :loading="busy"
                    :disabled="busy || disabled"
                    :tooltip-disabled="quiet"
                    aria-haspopup="menu"
                    @mouseenter="open || (quiet = false)"
                    @blur="open || (quiet = false)"
                />
            </template>
            <template
                v-for="(choice, index) of items"
                :key="choice.key"
            >
                <div
                    v-if="choice.dividerBefore && index > 0"
                    class="docs-menu__divider"
                    role="separator"
                />
                <button
                    type="button"
                    role="menuitem"
                    :aria-label="choice.subtitle ? `${choice.title}, ${choice.subtitle}` : choice.title"
                    class="docs-menu__item control-download-menu__item"
                    @click="select(choice)"
                    @keydown="move"
                >
                    <span class="control-download-menu__title">{{ choice.title }}</span>
                    <span
                        v-if="choice.subtitle"
                        class="control-download-menu__subtitle"
                    >{{ choice.subtitle }}</span>
                </button>
            </template>
        </control-menu>
        <span
            class="d-sr-only"
            aria-live="polite"
        >{{ error }}</span>
    </div>
</template>

<script setup lang="ts" generic="T extends DownloadChoice">
import { nextTick, ref, shallowRef, useId, watch } from "vue";
import ControlMenu from "@/components/shared/ControlMenu.vue";
import ControlIconButton from "@/components/shared/ControlIconButton.vue";
import useDownloadMenu, { type DownloadChoice } from "@/composables/useDownloadMenu";
import "@/styles/docs.css";

/**
 * A download button that opens a menu of choices, such as file formats. A choice saves the file at once. While a file
 * is made, the button is busy; a failure shows in the label of the button and is announced.
 */
const props = withDefaults(defineProps<{
    /** The choices of the menu, read each time the menu opens. */
    choices: () => T[];
    /** Makes and saves the file of a choice. */
    save: (choice: T) => Promise<unknown>;
    label: string;
    /** The element that holds the menu, such as an element in fullscreen, instead of the body of the page. */
    attach?: Element;
    /** Nothing can be saved yet, such as an image that is not loaded. */
    disabled?: boolean;
    /** The icon of the button, such as the icon of a table or image download. */
    icon?: string;
}>(), {
    attach: undefined,
    disabled: false,
    icon: "mdi-download"
});

const open = ref(false);
const menuId = useId();

/**
 * The tooltip of the button does not show while the menu is open, nor after it closes until the pointer enters the
 * button again or the button loses the focus, so that it never covers the menu or shows up as the menu closes.
 */
const quiet = ref(false);
watch(open, value => {
    if (value) {
        quiet.value = true;
    }
});

const items = shallowRef<T[]>([]);
const { busy, error, choose } = useDownloadMenu<T>(choice => props.save(choice));

/** The choices are read when the menu opens, and the focus goes to the first choice. */
const opened = async (value: boolean) => {
    if (!value) {
        return;
    }
    items.value = props.choices();
    await nextTick();
    document.getElementById(menuId)?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
};

const select = (choice: T) => {
    open.value = false;
    choose(choice);
};

/** The arrow keys, Home and End move the focus between the choices. */
const move = (event: KeyboardEvent) => {
    const items = [...(event.currentTarget as HTMLElement).parentElement!.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const index = items.indexOf(event.currentTarget as HTMLElement);
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[event.key];
    if (next !== undefined) {
        event.preventDefault();
        items[(next + items.length) % items.length].focus({ preventScroll: true });
    }
};
</script>

<style scoped>
.control-download-menu {
    display: inline-flex;
}

.control-download-menu__item {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 8px 12px;
}

.control-download-menu__title {
    color: var(--docs-text-strong);
}

.control-download-menu__subtitle {
    font-size: 12px;
    color: var(--docs-text-muted);
    font-variant-numeric: tabular-nums;
}
</style>
