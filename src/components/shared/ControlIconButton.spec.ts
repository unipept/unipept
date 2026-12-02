import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlIconButton from "./ControlIconButton.vue";

describe("ControlIconButton", () => {
    it("is a button named after its label, with its icon hidden from screen readers", async () => {
        const html = await renderComponent(ControlIconButton, { icon: "mdi-restore", label: "Reset the view" });

        expect(html).toMatch(/<button type="button" class="[^"]*control-icon-button[^"]*"[^>]*aria-label="Reset the view"/);
        expect(html).toMatch(/<i class="mdi-restore mdi v-icon[^"]*"[^>]*aria-hidden="true"/);
    });

    it("passes other attributes, such as disabled, to the button", async () => {
        const html = await renderComponent(ControlIconButton, { icon: "mdi-restore", label: "Reset the view", disabled: true });

        expect(html).toMatch(/<button type="button" class="v-btn v-btn--disabled[^"]*"[^>]*disabled/);
    });
});
