import { describe, expect, it } from "vitest";
import { h } from "vue";
import renderComponent from "../../../../tests/unit/renderComponent";
import SinglePeptideSection from "./SinglePeptideSection.vue";

describe("SinglePeptideSection", () => {
    it("is a card with a heading of the given level, its result, its controls, its content and its footer", async () => {
        const html = await renderComponent(
            SinglePeptideSection,
            { id: "go-terms", title: "GO terms", level: 3, result: "3 proteins · 5 terms" },
            { actions: () => h("button", { key: "filter" }, "Filter"), default: () => h("p", "Rows"), footer: () => "A hint" }
        );

        expect(html).toMatch(/<section class="spa-section spa-section--3"/);
        expect(html).toMatch(/<h3 id="go-terms" class="spa-section__heading spa-section__heading--3"[^>]*>GO terms<\/h3>/);
        expect(html).toMatch(/spa-section__result[^>]*><!--\[-->3 proteins · 5 terms</);
        expect(html).toMatch(/class="spa-section__actions"[^>]*><button>Filter<\/button>/);
        expect(html).toMatch(/<p>Rows<\/p><!--\]--><div class="spa-section__footer"[^>]*><!--\[-->A hint/);
    });

    it("is a card of level 2 without a result, controls or footer when they are not given", async () => {
        const html = await renderComponent(SinglePeptideSection, { id: "proteins", title: "Matched proteins" }, { default: () => h("p", "List") });

        expect(html).toMatch(/<h2 id="proteins" class="spa-section__heading spa-section__heading--2"/);
        expect(html).not.toContain("spa-section__result");
        expect(html).not.toContain("spa-section__actions");
        expect(html).not.toContain("spa-section__footer");
    });

    it("starts with the controls beside the title, before it has measured the room", async () => {
        const html = await renderComponent(SinglePeptideSection, { id: "x", title: "X" }, { actions: () => h("button", { key: "a" }, "A") });

        expect(html).toMatch(/class="spa-section__head"/);
        expect(html).not.toContain("spa-section__head--stacked");
        expect(html).not.toContain("spa-section__actions--stacked");
    });
});
