import { describe, expect, it } from "vitest";
import { h } from "vue";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlMenu from "./ControlMenu.vue";

const activator = ({ props }: { props: Record<string, unknown> }) => h("button", props, "Sections");

describe("ControlMenu", () => {
    it("gives its button the state of the menu", async () => {
        const closed = await renderComponent(ControlMenu, { menuRole: "menu" }, { activator });
        const open = await renderComponent(ControlMenu, { menuRole: "menu", modelValue: true }, { activator });

        expect(closed).toMatch(/<button aria-haspopup="menu" aria-expanded="false" aria-controls="[^"]+"/);
        expect(open).toMatch(/<button aria-haspopup="menu" aria-expanded="true"/);
    });
});
