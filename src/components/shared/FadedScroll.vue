<template>
    <component
        :is="tag"
        ref="box"
        class="faded-scroll"
        data-fade=""
        :tabindex="needsFocus ? 0 : undefined"
    >
        <slot />
    </component>
</template>

<script setup lang="ts">
import { onUpdated, ref, useTemplateRef, watch } from "vue";
import useScrollFade from "@/composables/useScrollFade";

/**
 * A box that scrolls when its content does not fit, up and down, to the sides or both. It has no scrollbar: the edges
 * with more content past them fade out. The page gives it a size, such as a maximum height. A head that stays in view has
 * the class ui-sticky-head, and the cells of a column that does have ui-sticky-cell; the fades start next to these.
 */
withDefaults(defineProps<{
    /** The element of the box, such as ul for a list. */
    tag?: string;
}>(), {
    tag: "div"
});

const box = useTemplateRef<HTMLElement>("box");
const isScrollable = useScrollFade(box);

/** A box that scrolls takes the focus, so that the arrow keys can scroll it, unless something in it can. */
const needsFocus = ref(false);
const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";
const follow = () => {
    needsFocus.value = isScrollable.value && !box.value?.querySelector(FOCUSABLE);
};
watch(isScrollable, follow);
onUpdated(follow);
</script>

<style scoped>
/* Without the fades, because they would cover the ring too. */
.faded-scroll:focus-visible {
    mask-image: none;
    outline: 2px solid var(--ui-action);
    outline-offset: -2px;
}
</style>
