// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { h } from "vue";
import mountComponent from "../../../tests/unit/mountComponent";
import UiCallout from "./UiCallout.vue";

const text = () => h("p", "Use AALTER.");

describe("UiCallout", () => {
    it("has a title above its text", async () => {
        const { wrapper } = await mountComponent(UiCallout, { type: "tip", title: "A tip" }, { default: text });

        expect(wrapper.classes()).toEqual(expect.arrayContaining(["ui-callout", "tip", "custom-block"]));
        expect(wrapper.get("p.custom-block-title").text()).toBe("A tip");
        expect(wrapper.text()).toMatch(/^A tip\s*Use AALTER\.$/);
        expect(wrapper.find(".ui-callout__actions").exists()).toBe(false);
    });

    it("takes another element for its title, and actions", async () => {
        const { wrapper } = await mountComponent(
            UiCallout,
            { type: "danger", title: "The analysis failed", titleTag: "h2" },
            { default: text, actions: () => h("button", "Try again") }
        );

        expect(wrapper.get("h2.custom-block-title").text()).toBe("The analysis failed");
        expect(wrapper.get(".ui-callout__actions button").text()).toBe("Try again");
    });

    it("has no title element without a title", async () => {
        const { wrapper } = await mountComponent(UiCallout, { type: "success" }, { default: text });

        expect(wrapper.classes()).toEqual(expect.arrayContaining(["success", "ui-callout--untitled"]));
        expect(wrapper.find(".custom-block-title").exists()).toBe(false);
        expect(wrapper.text()).toBe("Use AALTER.");
    });
});
