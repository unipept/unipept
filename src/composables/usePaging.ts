import { computed, type MaybeRefOrGetter, ref, toValue, watch } from "vue";

/** The number of rows on a page. */
const size = 5;

/** The rows of a list per page. Other rows, such as those of a filter, start at the first page. */
export default function usePaging<T>(rows: MaybeRefOrGetter<T[]>) {
    const current = ref(1);
    const page = computed(() => toValue(rows).slice((current.value - 1) * size, current.value * size));

    watch(() => toValue(rows), () => current.value = 1);

    return { current, page, size };
}
