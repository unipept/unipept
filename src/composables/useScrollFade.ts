import { useDebounceFn, useEventListener, useMutationObserver, useResizeObserver } from "@vueuse/core";
import { computed, type MaybeRefOrGetter, ref, shallowRef, toValue, watch } from "vue";

/** An edge with less than this past it, in pixels, does not fade: sizes are not always whole pixels. */
const ROUNDING = 2;

/**
 * A fade starts this far under what stays in view, in pixels. That can end between two pixels of the screen, where a line
 * of what scrolls below it would show.
 */
const OVERLAP = 1;

/** A movement is over when nothing scrolls for this long, in milliseconds. */
const PAUSE = 150;

/**
 * Sets the edges with more content past them in the attribute data-fade, and returns whether there are any. A fade starts
 * after what stays in view at its edge: a head with the class ui-sticky-head, or a first column of cells with the class
 * ui-sticky-cell.
 */
function fadeEdges(box: HTMLElement): boolean {
    const { scrollTop, scrollLeft, scrollHeight, scrollWidth, clientHeight, clientWidth } = box;
    const past = {
        top: scrollTop,
        right: scrollWidth - clientWidth - scrollLeft,
        bottom: scrollHeight - clientHeight - scrollTop,
        left: scrollLeft
    };
    const edges = Object.entries(past).filter(([, size]) => size >= ROUNDING).map(([edge]) => edge);
    box.dataset.fade = edges.join(" ");

    const { top, left } = box.getBoundingClientRect();
    const head = box.querySelector(".ui-sticky-head");
    const cell = box.querySelector(".ui-sticky-cell");
    box.toggleAttribute("data-still", Boolean(head ?? cell));
    if (head) {
        const isSticky = getComputedStyle(head).position === "sticky";
        box.style.setProperty("--ui-fade-head", `${isSticky ? head.getBoundingClientRect().bottom - top - OVERLAP : 0}px`);
    }
    if (cell) {
        box.style.setProperty("--ui-fade-side", `${cell.getBoundingClientRect().right - left - OVERLAP}px`);
    }
    return edges.length > 0;
}

/**
 * Lets boxes scroll without a scrollbar (`data-fade` in ui.css): every edge with more content past it fades out, up, down
 * and to both sides. A part of a template is a FadedScroll, which does all of this. This is for other boxes, such as a
 * list of Vuetify. It returns whether one of the boxes has more content than fits.
 *
 * A box where something stays in view (data-still) stops at its end without a bounce, which would move that too. While it
 * scrolls it has the attribute data-scrolling, which holds the movement in the box. The next movement at the end scrolls
 * the page.
 */
export default function useScrollFade(boxes: MaybeRefOrGetter<HTMLElement | HTMLElement[] | null | undefined>) {
    const all = computed(() => [toValue(boxes) ?? []].flat());
    /** The boxes and what is in them, because a box can keep its size when its content grows. */
    const parts = shallowRef<HTMLElement[]>([]);
    const isScrollable = ref(false);

    const measure = () => {
        isScrollable.value = all.value.map(fadeEdges).includes(true);
    };
    const follow = () => {
        parts.value = all.value.flatMap(box => [box, ...box.children as Iterable<HTMLElement>]);
        measure();
    };

    watch(all, follow, { immediate: true, flush: "post" });
    useMutationObserver(all, follow, { childList: true });
    useResizeObserver(parts, measure);

    const rest = useDebounceFn(() => all.value.forEach(box => delete box.dataset.scrolling), PAUSE);
    useEventListener(all, "scroll", ({ currentTarget }: Event) => {
        (currentTarget as HTMLElement).dataset.scrolling = "";
        measure();
        rest();
    }, { passive: true });
    // A trackpad goes on for a while after the box came to its end
    useEventListener(all, "wheel", ({ currentTarget }: Event) => {
        if ("scrolling" in (currentTarget as HTMLElement).dataset) {
            rest();
        }
    }, { passive: true });

    return isScrollable;
}
