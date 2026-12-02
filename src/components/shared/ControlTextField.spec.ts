import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlTextField from "./ControlTextField.vue";
import ControlFilterField from "./ControlFilterField.vue";

describe("ControlTextField", () => {
    it("is an outlined field in the look of the docs, with its value and label", async () => {
        const html = await renderComponent(ControlTextField, { modelValue: "AALTER", "aria-label": "Peptide sequence" });

        expect(html).toMatch(/class="v-input[^"]*control-field docs-field"/);
        expect(html).toMatch(/<input value="AALTER"[^>]*aria-label="Peptide sequence"/);
        expect(html).toContain("v-field--variant-outlined");
    });

    it("has the larger height on request, and shows an error", async () => {
        const html = await renderComponent(ControlTextField, { modelValue: "AB1", large: true, errorMessages: "Peptide can only consist of letters", hideDetails: "auto" });

        expect(html).toMatch(/class="v-input[^"]*v-input--error[^"]*control-field--large"/);
        expect(html).toContain("Peptide can only consist of letters");
    });

    it("is disabled on request", async () => {
        expect(await renderComponent(ControlTextField, { modelValue: "", disabled: true })).toMatch(/<input[^>]*disabled/);
    });
});

describe("ControlFilterField", () => {
    it("is a text field with the filter placeholder, icon and widths", async () => {
        const html = await renderComponent(ControlFilterField, { modelValue: "", "aria-label": "Filter the GO terms" });

        expect(html).toMatch(/class="v-input[^"]*control-field docs-field control-filter" style="" data-width="220" data-min-width="120"/);
        expect(html).toMatch(/<input value placeholder="Filter"[^>]*aria-label="Filter the GO terms"/);
        expect(html).toContain("mdi-magnify");
    });
});
