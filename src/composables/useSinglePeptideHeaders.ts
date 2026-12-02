import { inject, type InjectionKey, onBeforeUnmount, provide, ref, type Ref, watch } from "vue";
import type { MarkdownHeader } from "virtual:docs-pages";

const HEADERS: InjectionKey<Ref<MarkdownHeader[]>> = Symbol("single peptide headers");

/** The headings of "On this page" of a single peptide page, which the content below it sets. */
export function provideSinglePeptideHeaders(): Ref<MarkdownHeader[]> {
    const headers = ref<MarkdownHeader[]>([]);
    provide(HEADERS, headers);
    return headers;
}

/** Shows the headings in "On this page" of the page while the component is on the page. */
export function useSinglePeptideHeaders(headers: Ref<MarkdownHeader[]>): void {
    const target = inject(HEADERS, undefined);
    if (!target) {
        return;
    }
    watch(headers, value => target.value = value, { immediate: true });
    onBeforeUnmount(() => target.value = []);
}
