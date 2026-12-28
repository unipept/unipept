import { shallowRef, watch, type Ref } from "vue";
import { useMutationObserver } from "@vueuse/core";
import type { MarkdownHeader } from "virtual:docs-pages";

/**
 * The headings of "On this page": the titles with an id of all cards in an element, in the order of the page. They follow
 * the cards that come and go. It is empty with fewer than two of them, because then there is nothing to choose.
 */
export default function usePageHeadings(element: Ref<HTMLElement | null>): Ref<MarkdownHeader[]> {
    const headings = shallowRef<MarkdownHeader[]>([]);

    const read = () => {
        const found = [...element.value?.querySelectorAll("h2[id]") ?? []].map(({ id, textContent }) =>
            ({ slug: id, title: textContent.trim(), level: 2, link: `#${id}`, children: [] }));
        const next = found.length < 2 ? [] : found;
        if (JSON.stringify(next) !== JSON.stringify(headings.value)) {
            headings.value = next;
        }
    };

    watch(element, read, { flush: "post" });
    useMutationObserver(element, read, { childList: true, subtree: true, characterData: true });

    return headings;
}
