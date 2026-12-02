import { describe, expect, it, vi } from "vitest";
vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));
import renderComponent from "../../../../tests/unit/renderComponent";
import { annotation, routerAt, termRow } from "../../../../tests/unit/reportFakes";
import SinglePeptideFunctionCard from "./SinglePeptideFunctionCard.vue";

const annotations = [
    annotation("go-terms", "GO terms", ["term", "terms"], [termRow("GO:1", "a", "biological process", 3), termRow("GO:2", "b", "molecular function", 1)]),
    annotation("ec-numbers", "EC numbers", ["number", "numbers"], [], 0),
    annotation("interpro", "InterPro", ["entry", "entries"], [termRow("IPR:IPR1", "c", "family", 2)], 2)
];

describe("SinglePeptideFunctionCard", () => {
    it("shows the line of all annotations and a line per kind with a link to its card that keeps the query", async () => {
        const html = await renderComponent(
            SinglePeptideFunctionCard,
            { annotations, functionLine: "3 of the 4 matched proteins have an annotation", proteins: 4 },
            {},
            [await routerAt("/spa/MDGTEYIIVK?equate=true")]
        );

        expect(html).toMatch(/<h2 id="function"[^>]*>Function<\/h2>/);
        expect(html).toContain("3 of the 4 matched proteins have an annotation");
        const links = [...html.matchAll(/<a [^>]*href="([^"]+)" class="[^"]*docs-link"[^>]*>([^<]+)</g)].map(m => [m[1], m[2].trim()]);
        expect(links).toEqual([
            ["/spa/MDGTEYIIVK?equate=true#go-terms", "GO terms"],
            ["/spa/MDGTEYIIVK?equate=true#ec-numbers", "EC numbers"],
            ["/spa/MDGTEYIIVK?equate=true#interpro", "InterPro"]
        ]);
        expect(html).toContain("3 proteins · 2 terms");
        expect(html).toContain("0 proteins · 0 numbers");
        expect(html).toContain("2 proteins · 1 entry");
        // The bars are the share of the four matched proteins
        expect([...html.matchAll(/protein-share__fill" style="width:([\d.]+)%;/g)].map(m => m[1])).toEqual(["75", "0", "50"]);
    });
});
