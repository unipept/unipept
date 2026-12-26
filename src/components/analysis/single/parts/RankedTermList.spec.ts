// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { names, rowNames } from "../../../../../tests/unit/mountComponent";
import RankedTermList from "./RankedTermList.vue";

const terms = (counts: number[], name = "term") => counts.map((count, i) => ({
    code: `GO:${name}${i}`, name: `${name} ${i}`, count, url: `https://example.org/${i}`
}));

describe("RankedTermList", () => {
    it("shows each term with its link, its detail and its number of proteins", async () => {
        const { page } = await mountComponent(RankedTermList, { terms: [{ ...terms([1200])[0], detail: "family" }, terms([1])[0]] });

        expect(rowNames(page)).toEqual(["term 0", "term 0"]);
        expect(page.get("a").attributes()).toMatchObject({ href: "https://example.org/0", target: "_blank" });
        expect(names(page, ".ranked-terms__detail")).toEqual(["family"]);
        expect(page.findAll(".protein-share__text").map(text => text.text())).toEqual([expect.stringMatching(/^1\s200 proteins$/), "1 protein"]);
    });

    it("measures the bars against the first term, also on the second page", async () => {
        const { page } = await mountComponent(RankedTermList, { terms: terms([10, 9, 8, 7, 6, 5]) });
        const bars = () => page.findAll(".protein-share__fill").map(bar => bar.attributes("style"));
        expect(bars()[0]).toBe("width: 100%;");

        await page.get('[aria-label="Next page"]').trigger("click");

        expect(rowNames(page)).toEqual(["term 5"]);
        expect(bars()).toEqual(["width: 50%;"]);
    });

    it("has a pager only for more than five terms, and starts again at the first page for other terms", async () => {
        const { page, props } = await mountComponent(RankedTermList, { terms: terms([5, 4, 3, 2, 1]) });
        expect(page.find(".control-pager").exists()).toBe(false);

        props.terms = terms([9, 8, 7, 6, 5, 4, 3]);
        await flushPromises();
        await page.get('[aria-label="Next page"]').trigger("click");
        expect(rowNames(page)).toEqual(["term 5", "term 6"]);

        props.terms = terms([6, 5, 4, 3, 2, 1], "other");
        await flushPromises();
        expect(rowNames(page)[0]).toBe("other 0");
    });
});
