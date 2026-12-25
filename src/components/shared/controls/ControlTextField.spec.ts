// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { h } from "vue";
import mountComponent from "../../../../tests/unit/mountComponent";
import ControlFilterField from "./ControlFilterField.vue";
import ControlTextField from "./ControlTextField.vue";

describe("ControlTextField", () => {
    it("has its value and label, and gives the text that is typed", async () => {
        const { page, props } = await mountComponent(ControlTextField, { modelValue: "AALTER", "aria-label": "Peptide sequence" });
        const input = page.get<HTMLInputElement>("input");

        expect(input.attributes("aria-label")).toBe("Peptide sequence");
        expect(input.element.value).toBe("AALTER");
        expect(page.find(".v-input__details").exists()).toBe(false);

        await input.setValue("MDGTEYIIVK");
        expect(props.modelValue).toBe("MDGTEYIIVK");
    });

    it("has the larger height on request, and shows an error", async () => {
        const { page } = await mountComponent(ControlTextField, {
            modelValue: "AB1", large: true, errorMessages: "Peptide can only consist of letters", hideDetails: "auto"
        });

        expect(page.find(".control-field--large").exists()).toBe(true);
        expect(page.get("[role=alert]").text()).toBe("Peptide can only consist of letters");
    });

    it("passes its slots with their values to the field", async () => {
        const { page } = await mountComponent(ControlTextField, { modelValue: "" }, {
            "append-inner": () => h("button", "Search"),
            loader: ({ isActive }: { isActive: boolean }) => h("i", { class: "loader" }, String(isActive))
        });

        expect(page.get("button").text()).toBe("Search");
        expect(page.get(".loader").text()).toBe("false");
    });
});

describe("ControlFilterField", () => {
    it("is a text field with the filter placeholder, icon and widths", async () => {
        const { page, props } = await mountComponent(ControlFilterField, { modelValue: "", "aria-label": "Filter the GO terms" });
        const field = page.get(".control-filter");

        expect(field.classes()).toContain("control-field");
        expect(field.attributes()).toMatchObject({ "data-width": "220", "data-min-width": "120" });
        expect(field.find(".mdi-magnify").exists()).toBe(true);
        expect(field.get("input").attributes()).toMatchObject({ placeholder: "Filter", "aria-label": "Filter the GO terms" });

        await field.get("input").setValue("binding");
        expect(props.modelValue).toBe("binding");
    });
});
