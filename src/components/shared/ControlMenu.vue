<template>
    <v-menu
        v-model="open"
        :location="location"
        :offset="offset"
        transition="docs-fade"
        :close-on-content-click="closeOnContentClick"
        :attach="attach"
    >
        <template #activator="{ props: activator }">
            <slot
                name="activator"
                :props="activator"
                :open="open"
            />
        </template>
        <component
            :is="tag"
            :id="menuId"
            :class="['docs-menu', menuClass]"
            :role="menuRole"
            :aria-label="menuLabel"
            :style="minWidth === undefined ? undefined : { minWidth: `${minWidth}px` }"
        >
            <slot />
        </component>
    </v-menu>
</template>

<script setup lang="ts">
import "@/styles/docs.css";

/**
 * A menu that opens below a button, as one surface in the look of the docs menus. The page gives the button and the
 * items, with the classes docs-menu__item and docs-menu__item--current. The menu is at least as wide as the button,
 * and at most as wide as the window.
 */
withDefaults(defineProps<{
    /** The element of the menu, such as nav for a menu of links. */
    tag?: string;
    menuClass?: string;
    menuId?: string;
    menuRole?: string;
    menuLabel?: string;
    /** The smallest width of the menu in pixels, when it is wider than the button. */
    minWidth?: number;
    /** Whether a click in the menu closes it, as for links. A select closes the menu itself. */
    closeOnContentClick?: boolean;
    /** The element that holds the menu, such as an element in fullscreen, instead of the body of the page. */
    attach?: Element;
    /** The side of the button where the menu opens, and the edge it lines up with. */
    location?: "bottom start" | "bottom end";
    /** The space between the button and the menu in pixels. */
    offset?: number;
}>(), {
    tag: "div",
    menuClass: undefined,
    menuId: undefined,
    menuRole: undefined,
    menuLabel: undefined,
    minWidth: undefined,
    closeOnContentClick: true,
    attach: undefined,
    location: "bottom start",
    offset: undefined
});

const open = defineModel<boolean>({ default: false });
</script>
