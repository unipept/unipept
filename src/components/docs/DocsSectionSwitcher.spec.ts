// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { focused } from "../../../tests/unit/mountComponent";
import { routerAt } from "../../../tests/unit/renderComponent";
import type { DocsSection } from "@/logic/docs/DocsSections";
import DocsSectionSwitcher from "./DocsSectionSwitcher.vue";

const section = (name: string, title: string, more = {}) => ({ name, title, path: `/${name}`, ...more } as DocsSection);
const cli = section("clidocs", "Command line");
const api = section("apidocs", "API");
const desktop = section("desktop", "Desktop", { deprecated: true });

/** The switcher on the pages of a section, with its menu open. */
const openAt = async (current: DocsSection) => {
    const router = await routerAt(current.path);
    const { page } = await mountComponent(DocsSectionSwitcher, { section: current, sections: [desktop, cli, api] }, {}, [router]);
    await page.get("button").trigger("click");
    await flushPromises();
    const links = page.findAll(".docs-menu__item");
    return { page, router, links };
};

describe("DocsSectionSwitcher", () => {
    it("links to each section in order, and to all documentation", async () => {
        const { page, links } = await openAt(cli);

        expect(page.get("button").text()).toContain("Command line");
        expect(page.find("nav[aria-label='Documentation sections']").exists()).toBe(true);
        expect(links.map(link => [link.text(), link.attributes("href")])).toEqual([
            ["API", "/apidocs"], ["Command line", "/clidocs"], ["DesktopDeprecated", "/desktop"], ["All documentation", "/docs"]
        ]);
    });

    it("marks the section of the page, and starts there", async () => {
        const { links } = await openAt(cli);

        expect(links.map(link => link.attributes("aria-current") === "true" && link.find(".mdi-check").exists())).toEqual([false, true, false, false]);
        expect(focused()).toBe("Command line");
    });

    it("goes to the section that is chosen, and closes", async () => {
        const { page, router, links } = await openAt(cli);

        await links[0].trigger("click");

        await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/apidocs"));
        expect(page.get("button").attributes("aria-expanded")).toBe("false");
    });
});
