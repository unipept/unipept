import { ref, watch } from "vue";
import { peptideRules } from "@/logic/utils/PeptideSequence";

/**
 * The text of a peptide field and its error. The field is checked only on a search: the error then is the first rule
 * that the text breaks. Typing, or a new text from elsewhere, such as the route, removes the error until the next search.
 */
export default function usePeptideInput(initial = "") {
    const input = ref(initial);
    const error = ref<string>();

    watch(input, () => error.value = undefined, { flush: "sync" });

    /** Checks the text, and returns whether it is a valid peptide. */
    const check = (): boolean => {
        const broken = peptideRules.map(rule => rule(input.value)).find(result => result !== true);
        error.value = typeof broken === "string" ? broken : undefined;
        return error.value === undefined;
    };

    return { input, error, check };
}
