// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import ViewTransition from "./ViewTransition.vue";

/** The height of each view in pixels, which happy-dom does not measure. */
const HEIGHTS: Record<string, number> = { icicle: 300, tree: 100, table: 200 };

let mounted: ReturnType<typeof mountViews>;

/** Tells the component that its content has this height, as the browser does after a change. */
let resizeContent: (height: number) => void;

const mountViews = (reducedMotion: boolean) => {
    vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: reducedMotion }));
    vi.stubGlobal("ResizeObserver", class {
        constructor(report: (entries: unknown[]) => void) {
            resizeContent = height => report([{ contentRect: { height } }]);
        }

        observe = vi.fn();
        disconnect = vi.fn();
    });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        return { height: HEIGHTS[this.textContent!.trim()] } as DOMRect;
    });
    // The content is the name of the view. The test utilities replace a transition by default; this test needs the real one.
    return mount((props: { view: string, followResize?: boolean }) => h(ViewTransition, props, () => props.view), {
        props: { view: "icicle" },
        attachTo: document.body,
        global: { stubs: { transition: false } }
    });
};

const views = () => mounted.findAll(".view-transition__view").map(view => view.text());
const height = () => (mounted.element as HTMLElement).style.height;

describe("ViewTransition", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        mounted.unmount();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it("shows the new view after the old one, and goes from the height of the one to that of the other", async () => {
        mounted = mountViews(false);
        expect(height()).toBe("");

        await mounted.setProps({ view: "tree" });
        expect(views()).toEqual(["icicle"]);
        expect(height()).toBe("300px");

        await vi.advanceTimersByTimeAsync(50);
        expect(views()).toEqual(["tree"]);
        expect(height()).toBe("100px");
        expect(mounted.classes()).toContain("view-transition--animating");

        await vi.advanceTimersByTimeAsync(300);
        expect(height()).toBe("");
        expect(mounted.classes()).not.toContain("view-transition--animating");
    });

    it("ends on the last view when a change interrupts another", async () => {
        mounted = mountViews(false);

        await mounted.setProps({ view: "tree" });
        await mounted.setProps({ view: "table" });
        await vi.advanceTimersByTimeAsync(300);

        expect(views()).toEqual(["table"]);
        expect(height()).toBe("");
    });

    it("goes from the old to the new height when the content of a view changes height", async () => {
        mounted = mountViews(false);
        resizeContent(300);
        expect(height()).toBe("");

        resizeContent(120);
        expect(height()).toBe("300px");
        await vi.advanceTimersByTimeAsync(50);
        expect(height()).toBe("120px");
        await vi.advanceTimersByTimeAsync(300);
        expect(height()).toBe("");
    });

    it("follows its content again only after a change of the view", async () => {
        mounted = mountViews(false);
        resizeContent(300);

        await mounted.setProps({ view: "tree" });
        await vi.advanceTimersByTimeAsync(50);
        resizeContent(150);
        await vi.advanceTimersByTimeAsync(50);
        expect(height()).toBe("100px");

        await vi.advanceTimersByTimeAsync(300);
        resizeContent(120);
        expect(height()).toBe("150px");
    });

    it("leaves a change of the height to the content when followResize is off", async () => {
        mounted = mountViews(false);
        await mounted.setProps({ followResize: false });
        resizeContent(300);

        resizeContent(120);

        expect(height()).toBe("");
    });

    it("sets no height with reduced motion", async () => {
        mounted = mountViews(true);

        await mounted.setProps({ view: "tree" });
        expect(height()).toBe("");

        await vi.advanceTimersByTimeAsync(50);
        expect(views()).toEqual(["tree"]);
        expect(height()).toBe("");

        resizeContent(100);
        resizeContent(150);
        expect(height()).toBe("");
    });
});
