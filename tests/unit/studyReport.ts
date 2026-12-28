// Helpers for the tests of the pages that compare two groups.
import { flushPromises } from "@vue/test-utils";
import type { Page } from "./mountComponent";

/** Clicks the button with this text. */
export async function click(page: Page, name: string) {
    await page.findAll("button").find(button => button.text() === name)!.trigger("click");
    await flushPromises();
}

/** The text of an element, with ordinary spaces. */
export const text = (element: { text: () => string }) => element.text().replace(/[\s\u2009\u00a0]+/g, " ");

/** The rows of a list with shares, for example "A. hallii 28% → 6.0%". What the rows say below the name is in brackets. */
export const shareRows = (page: Pick<Page, "findAll">) => page.findAll(".share-list tbody tr").map(row => {
    const note = row.find(".share-list__note");
    return `${text(row.get(".share-list__name"))} ${row.findAll("td").map(text).join(" → ")}`
        + (note.exists() ? ` (${text(note)})` : "");
});
