import { inject, type InjectionKey, onBeforeUnmount, provide, shallowRef, type Ref, watch } from "vue";
import type { MarkdownHeader } from "virtual:docs-pages";

/**
 * A value that the page shows and that the content below its search bar sets: the page calls the first function, and
 * the content the second one. Without content that sets it, the value is empty.
 */
function pageValue<T>(name: string, empty: T): [() => Ref<T>, (source: Ref<T>) => void] {
    const key: InjectionKey<Ref<T>> = Symbol(name);

    return [
        () => {
            const value = shallowRef(empty);
            provide(key, value);
            return value;
        },
        source => {
            const target = inject(key, undefined);
            if (!target) {
                return;
            }
            watch(source, value => target.value = value, { immediate: true });
            onBeforeUnmount(() => target.value = empty);
        }
    ];
}

/** The headings of "On this page" of a single peptide page. */
export const [provideSinglePeptideHeaders, useSinglePeptideHeaders] = pageValue<MarkdownHeader[]>("single peptide headers", []);

/** Whether the content of a single peptide page analyses a peptide. */
export const [provideSinglePeptideLoading, useSinglePeptideLoading] = pageValue("single peptide loading", false);
