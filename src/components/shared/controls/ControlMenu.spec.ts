// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { h } from "vue";
import mountComponent, { focused } from "../../../../tests/unit/mountComponent";
import ControlMenu from "./ControlMenu.vue";

const activator = ({ props, open }: { props: Record<string, unknown>, open: boolean }) => h("button", { ...props, "data-open": open }, "Sections");

const item = (title: string, attributes: Record<string, unknown> = {}) =>
    h("a", { class: "ui-menu__item", tabindex: -1, ...attributes }, title);

const mountMenu = (props: Record<string, unknown> = {}, items = ["CLI", "API", "Datasets"].map(title => item(title))) =>
    mountComponent(ControlMenu, { menuRole: "menu", menuLabel: "Docs", menuId: "docs", ...props }, { activator, default: () => items });

/** Opens the menu with its button. */
const open = async ({ page }: Awaited<ReturnType<typeof mountMenu>>) => {
    await page.get("button").trigger("click");
    await flushPromises();
    return page.get("#docs");
};

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ControlMenu", () => {
    it("opens a menu with its id, its name and the given items", async () => {
        const mounted = await mountMenu();
        expect(mounted.page.find("[role=menu]").exists()).toBe(false);

        const menu = await open(mounted);

        expect(menu.attributes()).toMatchObject({ id: "docs", role: "menu", "aria-label": "Docs" });
        expect(menu.findAll(".ui-menu__item").map(entry => entry.text())).toEqual(["CLI", "API", "Datasets"]);
        expect(mounted.page.get("button").attributes()).toMatchObject({ "aria-expanded": "true", "data-open": "true" });
    });

    it("is the given element with the given smallest width", async () => {
        const menu = await open(await mountMenu({ tag: "nav", minWidth: 280 }));

        expect(menu.element.tagName).toBe("NAV");
        expect(menu.attributes("style")).toContain("min-width: 280px");
    });

    it("scrolls to the current item in the menu, not in the page", async () => {
        const focus = vi.spyOn(HTMLElement.prototype, "focus");
        const scroll = vi.spyOn(Element.prototype, "scrollIntoView");

        await open(await mountMenu());

        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
        await vi.waitFor(() => expect(scroll).toHaveBeenCalledWith({ block: "nearest" }));
    });

    it("opens with the focus on the current item", async () => {
        await open(await mountMenu({}, [item("CLI"), item("API", { class: "ui-menu__item ui-menu__item--current" })]));

        expect(focused()).toBe("API");
    });

    it.each([
        ["listbox", "stops at the first and the last item", ["CLI", "API", "Datasets", "Datasets", "API", "CLI", "Datasets"]],
        ["menu", "goes round", ["Datasets", "CLI", "API", "Datasets", "API", "CLI", "Datasets"]]
    ])("moves the focus with the arrows, Home and End, and in a %s %s", async (menuRole, _, expected) => {
        const mounted = await mountMenu({ menuRole });
        await open(mounted);

        const visited = [];
        for (const key of ["ArrowUp", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp", "Home", "End"]) {
            await mounted.page.get("#docs").trigger("keydown", { key });
            visited.push(focused());
        }

        expect(visited).toEqual(expected);
    });

    it.each([
        ["keeps the arrow keys for its items", [item("CLI")], true],
        ["leaves the arrow keys to the browser without items, so that they scroll it", [h("a", "A long page")], false]
    ])("%s", async (_, items, kept) => {
        const menu = await open(await mountMenu({}, items));
        const press = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true });

        menu.element.dispatchEvent(press);

        expect(press.defaultPrevented).toBe(kept);
    });

    it("starts in an input field, which keeps its keys until the arrow down goes to the items", async () => {
        const mounted = await mountMenu({ menuRole: "listbox" }, [h("input", { "aria-label": "Search" }), item("Aldolase")]);
        await open(mounted);
        expect(focused()).toBe("Search");

        const field = mounted.page.get("input");
        for (const key of ["a", "End", "ArrowUp"]) {
            await field.trigger("keydown", { key });
            expect(focused()).toBe("Search");
        }
        await field.trigger("keydown", { key: "ArrowDown" });
        expect(focused()).toBe("Aldolase");
    });

    it("passes over a disabled item", async () => {
        const menu = await open(await mountMenu({}, [item("CLI", { "aria-disabled": true }), item("API"), item("Datasets")]));

        expect(focused()).toBe("API");
        await menu.trigger("keydown", { key: "Home" });
        expect(focused()).toBe("API");
    });

    it("closes after a click on an item", async () => {
        const links = await mountMenu();

        await (await open(links)).get("a").trigger("click");

        expect(links.page.get("button").attributes("aria-expanded")).toBe("false");
    });

    it("stays open after a click on an item when the page closes it", async () => {
        const options = await mountMenu({ closeOnContentClick: false });

        await (await open(options)).get("a").trigger("click");

        expect(options.page.get("button").attributes("aria-expanded")).toBe("true");
    });

    it("is inside the given element, such as an element in fullscreen", async () => {
        const box = document.body.appendChild(document.createElement("div"));

        const menu = await open(await mountMenu({ attach: box }));

        expect(box.contains(menu.element)).toBe(true);
        box.remove();
    });
});
