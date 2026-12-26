// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { chooseIn, focused, names } from "../../../../tests/unit/mountComponent";
import { TABLE_FORMATS } from "@/composables/useCsvDownload";
import ControlDownloadMenu from "./ControlDownloadMenu.vue";
import ControlImageDownloadMenu from "./ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "./ControlTableDownloadMenu.vue";

const SMALL = { key: "small", title: "PNG", subtitle: "300 × 200" };
const LARGE = { key: "large", title: "PNG, high resolution", dividerBefore: true };

const mountMenu = (props: Record<string, unknown> = {}) =>
    mountComponent(ControlDownloadMenu, { choices: () => [SMALL, LARGE], save: async () => {}, label: "Download", ...props });

type Mounted = Awaited<ReturnType<typeof mountComponent>>;

const open = async ({ page, wrapper }: Mounted) => {
    await wrapper.get("button").trigger("click");
    await flushPromises();
    return page.get("[role=menu]");
};

afterEach(() => {
    vi.useRealTimers();
});

describe("ControlDownloadMenu", () => {
    it("is an icon button named after its label that opens a menu of the choices", async () => {
        const mounted = await mountMenu({ icon: "unipept:image-download" });
        expect(mounted.wrapper.get("button").attributes()).toMatchObject({
            "aria-label": "Download", "aria-haspopup": "menu", "aria-expanded": "false"
        });
        expect(mounted.wrapper.find(".unipept-icon-image-download").exists()).toBe(true);

        const menu = await open(mounted);

        expect(menu.attributes("aria-label")).toBe("Download");
        expect(names(menu, "[role=menuitem]")).toEqual(["PNG, 300 × 200", "PNG, high resolution"]);
        expect(menu.findAll("[role=separator]")).toHaveLength(1);
    });

    it("saves the choice that is clicked, closes, and gives the focus back to the button", async () => {
        const save = vi.fn(async () => {});
        const mounted = await mountMenu({ save });

        await chooseIn(mounted.page, "Download", "PNG, high");

        expect(save.mock.calls).toEqual([[LARGE]]);
        expect(mounted.wrapper.get("button").attributes("aria-expanded")).toBe("false");
        expect(focused()).toBe("Download");
    });

    it("reads the choices again each time it opens", async () => {
        const choices = vi.fn().mockReturnValueOnce([SMALL]).mockReturnValueOnce([LARGE]);
        const mounted = await mountMenu({ choices });

        await chooseIn(mounted.page, "Download", "PNG, 300");

        expect(names(await open(mounted), "[role=menuitem]")).toEqual(["PNG, high resolution"]);
    });

    it("is busy while a file is made, and saves no second file then", async () => {
        let finish = () => {};
        const save = vi.fn(() => new Promise<void>(resolve => finish = resolve));
        const mounted = await mountMenu({ save });

        await chooseIn(mounted.page, "Download", "PNG, 300");
        expect(mounted.wrapper.find(".v-btn--loading").exists()).toBe(true);
        await chooseIn(mounted.page, "Download", "PNG, high");
        expect(save).toHaveBeenCalledOnce();

        finish();
        await flushPromises();
        expect(mounted.wrapper.find(".v-btn--loading").exists()).toBe(false);
    });

    it("shows a message after a failure, until it is dismissed or the next choice", async () => {
        const save = vi.fn().mockRejectedValue(new Error("No space left"));
        const { page } = await mountMenu({ save });
        const shown = () => page.findAll(".v-snackbar--active").map(message => message.get("[role=alert]").text());
        expect(shown()).toEqual([]);

        await chooseIn(page, "Download", "PNG, 300");
        expect(shown()).toEqual(["The file could not be saved. Please try again."]);
        expect(focused()).toBe("Download");

        await page.get(".v-snackbar button").trigger("click");
        expect(shown()).toEqual([]);

        await chooseIn(page, "Download", "PNG, 300");
        expect(shown()).toHaveLength(1);
        save.mockResolvedValue(true);
        await chooseIn(page, "Download", "PNG, 300");
        expect(shown()).toEqual([]);
    });

    it("shows the message in the element that holds the menu, such as one in fullscreen", async () => {
        const attach = document.body.appendChild(document.createElement("div"));
        const { page } = await mountMenu({ attach, save: () => Promise.reject(new Error("No space left")) });

        await chooseIn(page, "Download", "PNG, 300");

        expect(attach.querySelector("[role=alert]")).not.toBeNull();
        attach.remove();
    });

    it("does not open when it is disabled", async () => {
        const { page, wrapper } = await mountMenu({ disabled: true });

        wrapper.get<HTMLElement>("button").element.click();
        await flushPromises();

        expect(page.find("[role=menu]").exists()).toBe(false);
    });

    it("shows no tooltip while the menu is open, nor after it closes until the pointer returns", async () => {
        vi.useFakeTimers();
        const { page, wrapper } = await mountMenu();
        const button = wrapper.get("button");
        const tooltip = async () => {
            await vi.advanceTimersByTimeAsync(1000);
            return page.get(".v-tooltip .v-overlay__content").isVisible();
        };
        await button.trigger("mouseenter");
        expect(await tooltip()).toBe(true);

        await button.trigger("click");
        expect(await tooltip()).toBe(false);

        await page.get("[role=menuitem]").trigger("click");
        expect(await tooltip()).toBe(false);

        await button.trigger("mouseleave");
        await button.trigger("mouseenter");
        expect(await tooltip()).toBe(true);
    });
});

describe("In fullscreen", () => {
    it.each([
        ["ControlDownloadMenu", ControlDownloadMenu, { choices: () => [SMALL], label: "Download" }],
        ["ControlTableDownloadMenu", ControlTableDownloadMenu, {}],
        ["ControlImageDownloadMenu", ControlImageDownloadMenu, { image: () => undefined }]
    ])("%s opens its menu inside the element that fills the screen", async (_, component, props) => {
        const attach = document.body.appendChild(document.createElement("div"));

        const menu = await open(await mountComponent(component, { save: async () => {}, attach, ...props }));

        expect(attach.contains(menu.element)).toBe(true);
        attach.remove();
    });
});

describe("ControlTableDownloadMenu", () => {
    it("saves the table in the chosen format", async () => {
        const save = vi.fn(async () => {});
        const mounted = await mountComponent(ControlTableDownloadMenu, { save });
        expect(mounted.wrapper.get("button").attributes("aria-label")).toBe("Download the table");
        expect(mounted.wrapper.find(".unipept-icon-table-download").exists()).toBe(true);

        await chooseIn(mounted.page, "Download", "Semicolon");

        expect(save.mock.calls).toEqual([[TABLE_FORMATS[1]]]);
    });
});

describe("ControlImageDownloadMenu", () => {
    const image = () => {
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 300 200");
        return svg;
    };

    it("offers an SVG and two PNGs with their sizes, and saves the image in the chosen format", async () => {
        const save = vi.fn(async () => {});
        const mounted = await mountComponent(ControlImageDownloadMenu, { image, save });
        expect(mounted.wrapper.get("button").attributes("aria-label")).toBe("Download as image");
        expect(mounted.wrapper.find(".unipept-icon-image-download").exists()).toBe(true);

        const choices = names(await open(mounted), "[role=menuitem]");
        expect(choices).toHaveLength(3);
        expect(choices[1]).toContain("300 × 200");
        expect(choices[2]).toMatch(/1\s200 × 800/);

        await mounted.page.findAll("[role=menuitem]")[2].trigger("click");
        expect(save.mock.calls).toEqual([[{ type: "png", scale: 4 }]]);
    });

    it("gives the size on the page of an image without a view box", async () => {
        const plain = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        Object.defineProperties(plain, { clientWidth: { value: 640 }, clientHeight: { value: 480 } });

        const mounted = await mountComponent(ControlImageDownloadMenu, { image: () => plain, save: async () => {} });

        expect(names(await open(mounted), "[role=menuitem]")[1]).toContain("640 × 480");
    });
});
