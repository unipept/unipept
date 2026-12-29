// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import mountComponent, { type } from "../../../tests/unit/mountComponent";
import { routerAt } from "../../../tests/unit/renderComponent";
import DocsSearch from "./DocsSearch.vue";

// The search index never arrives
vi.mock("@/logic/docs/DocsSearch", () => ({ loadDocsSearch: () => new Promise(() => {}) }));

describe("DocsSearch", () => {
    it("says that it is loading while there is no search index yet", async () => {
        const { page } = await mountComponent(DocsSearch, {}, {}, [await routerAt("/")]);

        await page.get("button").trigger("click");
        expect(page.text()).not.toContain("Loading…");

        await type(page, "Search the documentation", "pept2lca");
        await vi.waitFor(() => expect(page.get(".docs-search__message").text()).toBe("Loading…"));
    });
});
