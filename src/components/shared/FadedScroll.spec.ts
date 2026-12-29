// @vitest-environment happy-dom
import type { DOMWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";
import mountComponent from "../../../tests/unit/mountComponent";
import FadedScroll from "./FadedScroll.vue";

/** The sizes and the place of the box: 200 by 100 pixels, with content of 500 by 400. */
const sizes = { clientWidth: 200, clientHeight: 100, scrollWidth: 500, scrollHeight: 400 };

const layOut = (own: Partial<typeof sizes> = {}) => {
    for (const [name, size] of Object.entries({ ...sizes, ...own })) {
        vi.spyOn(HTMLElement.prototype, name as "clientWidth", "get").mockReturnValue(size);
    }
};

const fades = (page: DOMWrapper<Element>) => page.get(".faded-scroll").attributes("data-fade");

const scrollTo = async (page: DOMWrapper<Element>, left: number, top: number) => {
    const box = page.get(".faded-scroll");
    Object.assign(box.element, { scrollLeft: left, scrollTop: top });
    await box.trigger("scroll");
};

const mountWith = (content: () => unknown, props = {}) =>
    mountComponent(defineComponent(() => () => h(FadedScroll, props, { default: content })));

afterEach(() => vi.restoreAllMocks());

describe("FadedScroll", () => {
    it.each([
        { left: 0, top: 0, faded: "right bottom" },
        { left: 100, top: 50, faded: "top right bottom left" },
        { left: 300, top: 300, faded: "top left" },
        // Rounding of a size
        { left: 1, top: 299.5, faded: "top right" }
    ])("fades the edges with more content past them at $left, $top", async ({ left, top, faded }) => {
        layOut();
        const { page } = await mountWith(() => "Text");

        await scrollTo(page, left, top);

        expect(fades(page)).toBe(faded);
    });

    it("has no fades when everything fits, until the content grows", async () => {
        layOut({ scrollWidth: 200, scrollHeight: 100 });
        const lines = ref(1);
        const { page } = await mountWith(() => Array.from({ length: lines.value }, () => h("p", "Text")));
        expect(fades(page)).toBe("");

        layOut({ scrollWidth: 200 });
        lines.value = 9;

        await vi.waitFor(() => expect(fades(page)).toBe("bottom"));
    });

    it("holds a movement in the box until it is over", async () => {
        vi.useFakeTimers();
        layOut();
        const { page } = await mountWith(() => "Text");
        const box = page.get(".faded-scroll");
        const isHeld = () => box.attributes("data-scrolling") !== undefined;

        // At the end, a movement does not scroll the box, so it is for the page
        await box.trigger("wheel");
        expect(isHeld()).toBe(false);

        await scrollTo(page, 0, 300);
        vi.advanceTimersByTime(100);
        await box.trigger("wheel");
        await vi.advanceTimersByTimeAsync(100);
        expect(isHeld()).toBe(true);

        await vi.advanceTimersByTimeAsync(100);
        expect(isHeld()).toBe(false);
        vi.useRealTimers();
    });

    it("starts the fades next to a head and a first column that stay in view", async () => {
        layOut();
        vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
            return this.matches(".ui-sticky-head") ? new DOMRect(10, 20, 500, 30)
                : this.matches(".ui-sticky-cell") ? new DOMRect(10, 50, 80, 20)
                    : new DOMRect(10, 20, 200, 100);
        });
        const { page } = await mountWith(() => [
            h("div", { class: "ui-sticky-head", style: "position: sticky" }), h("div", { class: "ui-sticky-cell" })
        ]);

        const { style } = page.get<HTMLElement>(".faded-scroll").element;
        // One pixel under them, so that no line shows between them and the fade
        expect(style.getPropertyValue("--ui-fade-head")).toBe("29px");
        expect(style.getPropertyValue("--ui-fade-side")).toBe("79px");
    });

    it.each([
        { inside: "ui-sticky-head", still: true }, { inside: "ui-sticky-cell", still: true }, { inside: "row", still: false }
    ])("has no bounce only when a part of it stays in view: $inside", async ({ inside, still }) => {
        const { page } = await mountWith(() => h("div", { class: inside }));

        expect(page.get(".faded-scroll").attributes("data-still") !== undefined).toBe(still);
    });

    it.each([
        { content: "a text", part: () => h("p", "Text"), tabindex: "0" },
        { content: "a link", part: () => h("a", { href: "#more" }, "More"), tabindex: undefined }
    ])("takes the focus itself only without something else to focus: $content", async ({ part, tabindex }) => {
        layOut();
        const { page } = await mountWith(part, { tag: "aside" });
        await nextTick();

        expect(page.get("aside.faded-scroll").attributes("tabindex")).toBe(tabindex);
    });

    it("no longer takes the focus when everything fits", async () => {
        layOut();
        const lines = ref(9);
        const { page } = await mountWith(() => Array.from({ length: lines.value }, () => h("p", "Text")));
        await nextTick();
        expect(page.get(".faded-scroll").attributes("tabindex")).toBe("0");

        layOut({ scrollWidth: 200, scrollHeight: 100 });
        lines.value = 1;

        await vi.waitFor(() => expect(page.get(".faded-scroll").attributes("tabindex")).toBeUndefined());
    });
});
