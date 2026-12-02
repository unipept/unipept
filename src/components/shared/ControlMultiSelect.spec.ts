import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlMultiSelect from "./ControlMultiSelect.vue";

describe("ControlMultiSelect", () => {
    it("is a combobox in the look of the docs fields with a chip per chosen value", async () => {
        const html = await renderComponent(ControlMultiSelect, { modelValue: ["genus", "species"], items: ["family", "genus", "species"], label: "ranks" });

        expect(html).toMatch(/class="v-input[^"]*v-select--multiple[^"]*control-multi-select docs-field"/);
        expect(html).toContain('role="combobox"');
        expect(html).toMatch(/v-field-label--floating[^>]*for="input-[^"]+"><!---->(<!--\[-->)?ranks/);
        expect(html).toMatch(/<input value="genus, species"[^>]*role="combobox"[^>]*aria-expanded="false"/);
        const chips = [...html.matchAll(/v-chip__content[^>]*>([^<]+)</g)].map(chip => chip[1]);
        expect(chips).toEqual(["genus", "species"]);
        expect(html).toMatch(/<button class="v-chip__close"[^>]*aria-label="Close"/);
    });

    it("has no chips without a chosen value", async () => {
        const html = await renderComponent(ControlMultiSelect, { modelValue: [], items: ["family"], label: "ranks" });

        expect(html).not.toContain("v-chip");
    });
});
