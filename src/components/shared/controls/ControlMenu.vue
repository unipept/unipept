<template>
    <v-menu
        v-model="open"
        :location="location"
        :offset="6"
        transition="ui-fade"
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
            ref="menu"
            :class="['ui-menu', menuClass]"
            :role="menuRole"
            :aria-label="menuLabel"
            :style="minWidth === undefined ? undefined : { minWidth: `${minWidth}px` }"
            @keydown="move"
        >
            <faded-scroll class="ui-menu__items">
                <slot />
            </faded-scroll>
        </component>
    </v-menu>
</template>

<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from "vue";
import FadedScroll from "@/components/shared/FadedScroll.vue";

/**
 * A menu that opens below a button, as one surface in the look of all menus. The page gives the button and the items,
 * with the classes ui-menu__item and ui-menu__item--current. The menu is at least as wide as the button, and at most as
 * wide as the window. It opens with the focus on the current item, or else on the first one; the arrow keys, Home and
 * End move through the items, and round in a menu of choices (the role "menu"). In a menu without items, those keys
 * scroll it. In a list of values, typing the start of a name goes to that item. An input field in the menu, such as
 * a search field, has the focus instead, and keeps its own keys: only the arrow down goes to the items.
 */
const props = withDefaults(defineProps<{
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
    /**
     * The element that holds the menu, such as an element in fullscreen, instead of the body of the page. With true,
     * the menu is next to its button in the page.
     */
    attach?: Element | true;
    /** The side of the button where the menu opens, and the edge it lines up with. */
    location?: "bottom start" | "bottom end";
}>(), {
    tag: "div",
    menuClass: undefined,
    menuId: undefined,
    menuRole: undefined,
    menuLabel: undefined,
    minWidth: undefined,
    closeOnContentClick: true,
    attach: undefined,
    location: "bottom start"
});

const open = defineModel<boolean>({ default: false });

const menu = useTemplateRef<HTMLElement>("menu");

const items = () => [...(menu.value?.querySelectorAll<HTMLElement>(".ui-menu__item:not([aria-disabled=true])") ?? [])];

watch(open, async isOpen => {
    if (isOpen) {
        await nextTick();
        const all = items();
        const field = menu.value?.querySelector<HTMLElement>("input");
        const first = all.find(item => item.matches(".ui-menu__item--current")) ?? all[0];
        // The menu gets its place in the next frame; a scroll to the item before that would move the page.
        (field ?? first)?.focus({ preventScroll: true });
        requestAnimationFrame(() => first?.scrollIntoView({ block: "nearest" }));
    }
});

/** The letters that were typed shortly after each other, and when the last one was. */
let typed = "";
let typedAt = 0;
const TYPING_PAUSE = 800;

const move = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement && event.key !== "ArrowDown") {
        return;
    }
    const all = items();
    const index = all.indexOf(document.activeElement as HTMLElement);
    const last = all.length - 1;
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: last }[event.key];
    if (next !== undefined && all.length > 0) {
        event.preventDefault();
        const place = props.menuRole === "menu" ? (next + all.length) % all.length : Math.min(Math.max(next, 0), last);
        all[place].focus();
    } else if (props.menuRole === "listbox" && /^[^\s]$/.test(event.key) && !event.ctrlKey && !event.metaKey) {
        typed = event.timeStamp - typedAt < TYPING_PAUSE ? typed + event.key.toLowerCase() : event.key.toLowerCase();
        typedAt = event.timeStamp;
        all.find(item => item.textContent!.trim().toLowerCase().startsWith(typed))?.focus();
    }
};
</script>
