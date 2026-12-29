import { useEventListener, useResizeObserver } from "@vueuse/core";
import { computed, type MaybeRefOrGetter, ref, shallowRef, toValue, watch } from "vue";

/** An edge with less than this past it, in pixels, does not fade: sizes are not always whole pixels. */
const ROUNDING = 2;

/**
 * The edges with more content past them get a class. A fade starts after what stays in view at its edge: a head with the
 * class ui-sticky-head, or a first column of cells with the class ui-sticky-cell.
 */
function fadeEdges(box: HTMLElement) {
    const { scrollTop, scrollLeft, scrollHeight, scrollWidth, clientHeight, clientWidth } = box;
    const past = {
        top: scrollTop,
        right: scrollWidth - clientWidth - scrollLeft,
        bottom: scrollHeight - clientHeight - scrollTop,
        left: scrollLeft
    };
    box.classList.add("ui-scroll-fade");
    for (const [edge, size] of Object.entries(past)) {
        box.classList.toggle(`ui-scroll-fade--${edge}`, size >= ROUNDING);
    }

    const { top, left } = box.getBoundingClientRect();
    const head = box.querySelector(".ui-sticky-head");
    const cell = box.querySelector(".ui-sticky-cell");
    if (head) {
        const isSticky = getComputedStyle(head).position === "sticky";
        box.style.setProperty("--ui-fade-head", `${isSticky ? head.getBoundingClientRect().bottom - top : 0}px`);
    }
    if (cell) {
        box.style.setProperty("--ui-fade-side", `${cell.getBoundingClientRect().right - left}px`);
    }
}

/**
 * Lets boxes scroll without a scrollbar (`ui-scroll-fade` in ui.css): every edge with more content past it fades out,
 * up, down and to both sides. It follows the size of a box and of its children; call `update` when it gets other children.
 * A part of the page is a FadedScroll, which does all of this. This is for boxes that are not in a template.
 */
export default function useScrollFade(boxes: MaybeRefOrGetter<HTMLElement | HTMLElement[] | null | undefined>) {
    const all = computed(() => [toValue(boxes) ?? []].flat());
    const parts = shallowRef<HTMLElement[]>([]);

    const isScrollable = ref(false);
    const measure = () => {
        all.value.forEach(fadeEdges);
        isScrollable.value = all.value.some(box => /ui-scroll-fade--/.test(box.className));
    };

    const update = () => {
        const current = all.value.flatMap(box => [box, ...box.children as Iterable<HTMLElement>]);
        if (current.length !== parts.value.length || current.some((part, i) => part !== parts.value[i])) {
            parts.value = current;
        }
        measure();
    };

    watch(all, update, { immediate: true, flush: "post" });
    useResizeObserver(parts, measure);
    useEventListener(all, "scroll", ({ currentTarget }: Event) => fadeEdges(currentTarget as HTMLElement), { passive: true });

    return { update, isScrollable };
}
