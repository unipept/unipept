// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent from "../../../tests/unit/mountComponent";
import { routerAt } from "../../../tests/unit/renderComponent";
import DocsTocMenu from "./DocsTocMenu.vue";

const headers = [
    { level: 2, title: "Input", slug: "input", link: "#input", children: [{ level: 3, title: "FASTA", slug: "fasta", link: "#fasta", children: [] }] }
];

const openMenu = async () => {
    const { page } = await mountComponent(DocsTocMenu, { headers }, {}, [await routerAt("/spa/AALTER?equate=true")]);
    await page.get("button").trigger("click");
    await flushPromises();
    return page;
};

describe("DocsTocMenu", () => {
    it("links to the headings of the page with its settings", async () => {
        const page = await openMenu();

        expect(page.get("button").text()).toBe("On this page");
        expect(page.findAll("a").map(link => [link.text(), link.attributes("href")])).toEqual([
            ["Input", "/spa/AALTER?equate=true#input"], ["FASTA", "/spa/AALTER?equate=true#fasta"]
        ]);
    });

    it("goes back to the top of the page, and closes", async () => {
        const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
        const page = await openMenu();

        await page.get(".docs-layout__back-to-top").trigger("click");
        await flushPromises();

        expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
        expect(page.get("button").attributes("aria-expanded")).toBe("false");
        scroll.mockRestore();
    });
});
