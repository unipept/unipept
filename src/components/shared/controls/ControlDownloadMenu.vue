<template>
    <!-- One element, a control of a row as an icon button, which holds the button, the menu and the message -->
    <div
        ref="root"
        class="control-download-menu control-icon-button"
    >
        <control-menu
            v-model="open"
            menu-role="menu"
            :menu-label="label"
            location="bottom end"
            :attach="attach"
            @update:model-value="opened"
        >
            <template #activator="{ props: activator }">
                <control-icon-button
                    v-bind="activator"
                    :icon="icon"
                    :label="label"
                    :loading="busy"
                    :disabled="disabled"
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
                >
                    <span class="control-download-menu__title">{{ choice.title }}</span>
                    <span
                        v-if="choice.subtitle"
                        class="control-download-menu__subtitle"
                    >{{ choice.subtitle }}</span>
                </button>
            </template>
        </control-menu>
        <v-snackbar
            v-model="failed"
            content-class="control-download-menu__failure"
            :timeout="-1"
            :attach="attach"
        >
            <span role="alert">The file could not be saved. Please try again.</span>
            <template #actions>
                <v-btn
                    variant="text"
                    color="var(--docs-danger-text)"
                    text="Dismiss"
                    @click="failed = false"
                />
            </template>
        </v-snackbar>
    </div>
</template>

<script setup lang="ts" generic="T extends DownloadChoice">
import { ref, shallowRef, useTemplateRef, watch } from "vue";
import ControlMenu from "@/components/shared/controls/ControlMenu.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import useDownloadMenu, { type DownloadChoice } from "@/composables/useDownloadMenu";
import "@/styles/docs.css";

/**
 * A download button that opens a menu of choices, such as file formats. A choice saves the file at once. While a file
 * is made, the button is busy; a failure shows in a message at the bottom of the page until it is dismissed or the next
 * choice.
 */
const props = withDefaults(defineProps<{
    /** The choices of the menu, read each time the menu opens. */
    choices: () => T[];
    /** Makes and saves the file of a choice. */
    save: (choice: T) => Promise<unknown>;
    label: string;
    /** The element that holds the menu and the message, such as an element in fullscreen, instead of the body of the page. */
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
const root = useTemplateRef<HTMLElement>("root");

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
const { busy, failed, choose } = useDownloadMenu<T>(choice => props.save(choice));

const opened = (value: boolean) => {
    if (value) {
        items.value = props.choices();
    }
};

/** Saves the file of a choice, and gives the focus back to the button. */
const select = (choice: T) => {
    root.value?.querySelector("button")?.focus();
    open.value = false;
    choose(choice);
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

/* The message has the colours of a danger callout. The page holds it outside this component, so its style is global. */
:global(.control-download-menu__failure) {
    border: 1px solid var(--docs-danger-border);
    border-radius: 8px;
    background: var(--docs-danger-bg);
    box-shadow: 0 8px 24px rgb(var(--docs-shadow) / 12%);
    color: var(--docs-text-strong);
}

:global(.control-download-menu__failure .v-btn) {
    letter-spacing: normal;
    text-transform: none;
}
</style>
