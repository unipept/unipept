import { ref } from "vue";

/** A choice of a download menu: a label, an optional second line, and whether a line separates it from the one above. */
export interface DownloadChoice {
    key: string;
    title: string;
    subtitle?: string;
    dividerBefore?: boolean;
}

/**
 * Saves a file for a choice of a download menu, one at a time: while a file is made, busy is true and another choice
 * does nothing. A failure sets the error, which the next choice clears.
 *
 * @param save Makes and saves the file of a choice.
 */
export default function useDownloadMenu<T>(save: (choice: T) => Promise<unknown>) {
    const busy = ref(false);
    const error = ref("");

    const choose = async (choice: T) => {
        if (busy.value) {
            return;
        }
        busy.value = true;
        error.value = "";
        try {
            await save(choice);
        } catch {
            error.value = "The file could not be saved. Please try again.";
        } finally {
            busy.value = false;
        }
    };

    return { busy, error, choose };
}
