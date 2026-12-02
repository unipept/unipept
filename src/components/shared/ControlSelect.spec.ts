import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlSelect from "./ControlSelect.vue";

const items = [
    { type: "subheader" as const, title: "Examples" },
    { title: "One peptide", value: 1 },
    { title: "Two peptides", value: 2, disabled: true },
    { type: "divider" as const },
    { title: "Your own input…", value: 3 }
];

describe("ControlSelect", () => {
    it("is a button that opens a listbox, named after its label and the chosen value", async () => {
        const html = await renderComponent(ControlSelect, { modelValue: 3, items, ariaLabel: "Request" });

        expect(html).toMatch(/<button type="button" class="control-select docs-control docs-control--menu" aria-haspopup="listbox" aria-expanded="false"/);
        expect(html).toContain('aria-label="Request, Your own input…"');
        expect(html).toMatch(/control-select__text[^>]*>Your own input…<\/span>/);
    });

    it("shows no value when the model is not a choice", async () => {
        const html = await renderComponent(ControlSelect, { modelValue: 9, items, ariaLabel: "Request" });

        expect(html).toMatch(/control-select__text[^>]*><\/span>/);
        expect(html).toContain('aria-label="Request"');
    });

    it("takes the given width, or that of its parent", async () => {
        expect(await renderComponent(ControlSelect, { modelValue: 1, items, width: 240 }))
            .toMatch(/class="control-select-box" style="--control-width:240px;"/);
        expect(await renderComponent(ControlSelect, { modelValue: 1, items }))
            .toMatch(/class="control-select-box" style=""/);
    });
});
