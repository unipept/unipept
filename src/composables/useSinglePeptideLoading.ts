import { computed, type ComputedRef, inject, type InjectionKey, onBeforeUnmount, provide, shallowRef, type Ref } from "vue";

const LOADING: InjectionKey<Ref<Ref<boolean> | undefined>> = Symbol("single peptide loading");

/**
 * Whether the content below the search bar of a single peptide page analyses a peptide. The newest report that
 * reports its state decides, so that a report that fades out does not change it.
 */
export function provideSinglePeptideLoading(): ComputedRef<boolean> {
    const current = shallowRef<Ref<boolean>>();
    provide(LOADING, current);
    return computed(() => current.value?.value ?? false);
}

/** Reports whether the component analyses a peptide, while the component is on the page. */
export function useSinglePeptideLoading(loading: Ref<boolean>): void {
    const target = inject(LOADING, undefined);
    if (!target) {
        return;
    }
    target.value = loading;
    onBeforeUnmount(() => {
        if (target.value === loading) {
            target.value = undefined;
        }
    });
}
