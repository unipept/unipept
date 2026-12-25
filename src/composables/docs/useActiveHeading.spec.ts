// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import mountComponent from "../../../tests/unit/mountComponent";
import useActiveHeading from "./useActiveHeading";

/** The place of each heading in the window, which happy-dom does not have. */
const tops: Record<string, number> = {};

/** Tells the composable that the page has another height, as the browser does. */
let resizePage: () => void;

vi.stubGlobal("ResizeObserver", class {
    constructor(private readonly report: () => void) {}

    observe(element: Element) {
        if (element === document.body) {
            resizePage = this.report;
        }
    }

    disconnect = vi.fn();
});

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

const mountPage = async (slugs = ref(Object.keys(tops))) => {
    const Page = defineComponent(() => {
        const active = useActiveHeading(slugs);
        return () => [h("output", active.value), ...Object.keys(tops).map(id => h("h2", { id, style: "scroll-margin-top: 136px" }))];
    });
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        return { top: tops[this.id] ?? 0 } as DOMRect;
    });
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(5000);
    const { page } = await mountComponent(Page);
    await nextFrame();
    return { slugs, active: () => page.get("output").text() };
};

describe("useActiveHeading", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        Object.keys(tops).forEach(id => delete tops[id]);
    });

    it("gives the last heading that is at its place, also when that is a few pixels lower", async () => {
        Object.assign(tops, { go: -300, ec: 20, interpro: 138, proteins: 900 });

        expect((await mountPage()).active()).toBe("interpro");
    });

    it("gives no heading that is still lower", async () => {
        Object.assign(tops, { go: -300, ec: 20, interpro: 160 });

        expect((await mountPage()).active()).toBe("ec");
    });

    it("follows a scroll and other headings", async () => {
        Object.assign(tops, { go: 136, ec: 700 });
        const { slugs, active } = await mountPage();
        expect(active()).toBe("go");

        tops.ec = 100;
        window.dispatchEvent(new Event("scroll"));
        await nextFrame();
        expect(active()).toBe("ec");

        slugs.value = ["go"];
        await nextFrame();
        await nextFrame();
        expect(active()).toBe("go");
    });

    it("follows a change of the height of the page, such as when content appears above a heading", async () => {
        Object.assign(tops, { go: -300, ec: 100 });
        const { active } = await mountPage();
        expect(active()).toBe("ec");

        tops.ec = 700;
        resizePage();
        await nextFrame();

        expect(active()).toBe("go");
    });
});
