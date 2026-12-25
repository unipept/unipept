// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import mountComponent, { focused } from "../../../tests/unit/mountComponent";
import fakeFullscreen from "../../../tests/unit/fakeFullscreen";
import FullscreenBox from "./FullscreenBox.vue";

/** A visualisation with a button that opens it in fullscreen, as in a card. */
const Card = defineComponent(() => {
    const box = ref<InstanceType<typeof FullscreenBox>>();
    return () => [
        h("button", { onClick: () => box.value!.toggle() }, "Fullscreen"),
        h(FullscreenBox, { ref: box, title: "Taxonomy", hint: "Click a cell to zoom in." }, {
            default: () => h("p", "Chart"),
            controls: ({ attach }: { attach?: Element }) => h("i", { class: "controls" }, String(attach === document.fullscreenElement))
        })
    ];
});

describe("FullscreenBox", () => {
    let removeFullscreen: () => void;

    beforeEach(() => {
        removeFullscreen = fakeFullscreen();
    });
    afterEach(() => removeFullscreen());

    const open = async () => {
        const { page } = await mountComponent(Card);
        const button = page.get<HTMLElement>("button");
        button.element.focus();
        await button.trigger("click");
        await flushPromises();
        return page;
    };

    it("shows only the visualisation on the page", async () => {
        const { page } = await mountComponent(Card);

        expect(page.get(".fullscreen-box").text()).toBe("Chart");
        expect(page.find("[role=region]").exists()).toBe(false);
    });

    it("is a region with its title, the hint and the controls while it fills the screen", async () => {
        const page = await open();

        const region = page.get("[role=region]");
        expect(region.element).toBe(document.fullscreenElement);
        expect(region.attributes("aria-label")).toBe("Taxonomy");
        expect(region.get(".fullscreen-box__hint").text()).toBe("Click a cell to zoom in.");
        // The menus of the controls open inside the element that fills the screen
        expect(region.get(".controls").text()).toBe("true");
        expect(region.text()).toContain("Chart");
    });

    it("leaves fullscreen with its button, and gives the focus back to the button that opened it", async () => {
        const page = await open();
        const exit = page.get<HTMLElement>('[aria-label="Exit fullscreen"]');
        exit.element.focus();

        await exit.trigger("click");
        await flushPromises();

        expect(document.fullscreenElement).toBeNull();
        expect(page.find(".fullscreen-box__bar").exists()).toBe(false);
        expect(focused()).toBe("Fullscreen");
    });
});
