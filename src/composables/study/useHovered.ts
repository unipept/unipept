import { onUpdated, ref } from "vue";
import type { Hovered } from "@/components/analysis/study/HoverText.vue";

/** What the mouse points at in a figure, for its HoverText. Each part of the figure gets the listeners of `pointing`. */
export default function useHovered() {
    const hovered = ref<Hovered>();
    const pointing = (text: string) => ({
        mouseenter: (event: MouseEvent) => {
            hovered.value = { element: event.currentTarget as HTMLElement, text };
        },
        mouseleave: () => {
            hovered.value = undefined;
        }
    });
    // A part that goes away below the mouse does not tell that the mouse leaves
    onUpdated(() => {
        if (hovered.value && !hovered.value.element.isConnected) {
            hovered.value = undefined;
        }
    });
    return { hovered, pointing };
}
