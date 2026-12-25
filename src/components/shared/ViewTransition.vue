<template>
    <div
        ref="box"
        :class="['view-transition', { 'view-transition--animating': height !== undefined }]"
        :style="height === undefined ? undefined : { height: `${height}px` }"
    >
        <transition
            name="docs-fade"
            mode="out-in"
            @before-leave="holdHeight"
            @enter="growToContent"
        >
            <div
                :key="view"
                ref="content"
                class="view-transition__view"
            >
                <slot />
            </div>
        </transition>
    </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useTemplateRef } from "vue";
import { useMediaQuery, useResizeObserver } from "@vueuse/core";
import "@/styles/docs.css";

/**
 * Content that changes with a view, such as a chart or a table. On a change of the view, the old content fades out,
 * the new content fades in, and the box goes from the height of the old content to that of the new content. The box
 * clips its content only while it changes. Without motion, the new content replaces the old content at once.
 *
 * When the content of a view changes height, for example when a filter or the pager changes the rows of a table, the
 * box goes to the new height without a fade, unless followResize is off.
 */
const props = withDefaults(defineProps<{
    /** The view that the content shows. A change of the view starts the transition. */
    view: string;
    /**
     * Whether the box follows a change of the height of the content of a view with a move. Content with transitions of
     * its own, such as cards with this component, changes its height without it.
     */
    followResize?: boolean;
}>(), {
    followResize: true
});

/** The time in which the box gets the height of the new content, as in the CSS below. */
const RESIZE_MS = 200;

const box = useTemplateRef<HTMLDivElement>("box");
const content = useTemplateRef<HTMLDivElement>("content");
const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

/** The fixed height of the box while the view changes, or undefined when the box follows its content. */
const height = ref<number>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** Whether the view changes, during which the height follows the views, not the content. */
let switching = false;
/** The last height of the content of the view. */
let contentHeight: number | undefined;

const release = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        height.value = undefined;
        switching = false;
    }, RESIZE_MS);
};

/** The box keeps its current height while the old content fades out, also when a change interrupts another. */
const holdHeight = () => {
    clearTimeout(timer);
    if (!reducedMotion.value && box.value) {
        switching = true;
        height.value = box.value.getBoundingClientRect().height;
    }
};

/** The box goes to the height of the new content, and follows its content again after that. */
const growToContent = (element: Element) => {
    if (height.value === undefined) {
        return;
    }
    height.value = element.getBoundingClientRect().height;
    release();
};

/**
 * The box goes from the old height of the content, or from its height on the screen while it moves, to the new height
 * of the content of the same view.
 */
const followContent = async (from: number, to: number) => {
    clearTimeout(timer);
    height.value = from;
    // The style also goes on the box at once, so that the new height is not on the screen before the old one.
    box.value!.style.height = `${from}px`;
    await nextTick();
    // The old height is on the screen before the new one, so that the box moves between them.
    box.value?.getBoundingClientRect();
    requestAnimationFrame(() => {
        height.value = to;
        release();
    });
};

useResizeObserver(content, ([entry]) => {
    const next = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
    const previous = contentHeight;
    contentHeight = next;
    if (!props.followResize || switching || reducedMotion.value || previous === undefined || Math.abs(next - previous) < 1 || !box.value) {
        return;
    }
    followContent(height.value === undefined ? previous : box.value.getBoundingClientRect().height, next);
});

onBeforeUnmount(() => clearTimeout(timer));
</script>

<style scoped>
.view-transition--animating {
    overflow: hidden;
    transition: height 0.2s ease;
}

/* Without motion, docs-fade has no transition, so the new content replaces the old content at once. */
@media (prefers-reduced-motion: no-preference) {
    .view-transition__view.docs-fade-enter-active,
    .view-transition__view.docs-fade-leave-active {
        transition-duration: 0.15s;
    }
}
</style>
