import { describe, expect, it } from "vitest";
import { h } from "vue";
import renderComponent from "../../../tests/unit/renderComponent";
import DocsCallout from "./DocsCallout.vue";

describe("DocsCallout", () => {
    it("has the markup of a Markdown callout, with the type as its title", async () => {
        const html = await renderComponent(DocsCallout, { type: "tip" }, { default: () => h("p", "Use AALTER.") });

        expect(html).toMatch(/<div class="docs-callout tip custom-block"[^>]*><p class="custom-block-title"[^>]*>TIP<\/p><!--\[--><p>Use AALTER.<\/p>/);
        expect(html).not.toContain("docs-callout__actions");
    });

    it("takes a title, the element of the title and actions", async () => {
        const html = await renderComponent(
            DocsCallout,
            { type: "danger", title: "The analysis failed", titleTag: "h2" },
            { default: () => h("p", "Try again."), actions: () => h("button", "Try again") }
        );

        expect(html).toMatch(/<h2 class="custom-block-title"[^>]*>The analysis failed<\/h2>/);
        expect(html).toMatch(/<div class="docs-callout__actions"[^>]*><!--\[--><button>Try again<\/button>/);
    });
});
