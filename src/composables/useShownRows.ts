import { computed, ref, watch } from "vue";
import type { Ref } from "vue";
import { matchesFilter } from "@/logic/utils/SinglePeptideReport";

/**
 * The rows of a long list that a card shows: one page of them, or of those that the user searches for.
 *
 * @param rows all rows, in their order
 * @param size the number of rows on a page
 * @param textsOf what the user can search for in a row
 * @param search the text that the user looks for
 * @param total the length of the whole list, when the card can leave out rows itself. The search then stays.
 */
export default function useShownRows<T>(
    rows: () => T[], size: number, textsOf: (row: T) => string[], search: Ref<string> = ref(""),
    total: () => number = () => rows().length
) {
    /** A list that is short enough to see at once has no search. */
    const canSearch = computed(() => total() > size);
    const found = computed(() => canSearch.value ? rows().filter(row => matchesFilter(textsOf(row), search.value)) : rows());
    return { search, canSearch, found, ...usePage(found, () => size) };
}

/** One page of a list. It starts again at the first one when the list or the size changes. */
export function usePage<T>(rows: Ref<T[]>, size: () => number) {
    /** The page, from 1. */
    const page = ref(1);
    watch([rows, size], () => page.value = 1);
    const shown = computed(() => rows.value.slice((page.value - 1) * size(), page.value * size()));
    return { page, shown };
}
