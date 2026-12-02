import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { annotation, termRow } from "../../../../tests/unit/reportFakes";
import SinglePeptideInterproCard from "./SinglePeptideInterproCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const rows = [
    termRow("IPR:IPR020818", "GroES chaperonin family", "family", 3, "family"),
    termRow("IPR:IPR011032", "GroES-like superfamily", "homologous superfamily", 3, "homologous superfamily"),
    termRow("IPR:IPR037124", "Chaperonin GroES domain superfamily", "homologous superfamily", 2, "homologous superfamily")
];

describe("SinglePeptideInterproCard", () => {
    it("shows all entries with their category, the category select, a filter and the download", async () => {
        const html = await renderComponent(SinglePeptideInterproCard, {
            annotation: annotation("interpro", "InterPro", ["entry", "entries"], rows), peptide: "MDGTEYIIVK"
        });

        expect(html).toContain("3 proteins · 3 entries");
        expect(html).toContain('aria-label="InterPro category, All categories (3)"');
        expect([...html.matchAll(/<a [^>]*class="docs-link docs-row__code"[^>]*>([^<]+)</g)].map(m => m[1]))
            .toEqual(["IPR:020818", "IPR:011032", "IPR:037124"]);
        expect([...html.matchAll(/ranked-terms__detail[^>]*>([^<]+)</g)].map(m => m[1].trim()))
            .toEqual(["family", "homologous superfamily", "homologous superfamily"]);
        expect(html).toContain('aria-label="Filter the InterPro entries"');
        expect(html).not.toContain("Next page");
    });

    it("shows only the line when no matched protein has an InterPro entry", async () => {
        const html = await renderComponent(SinglePeptideInterproCard, {
            annotation: annotation("interpro", "InterPro", ["entry", "entries"], [], 0), peptide: "MDGTEYIIVK"
        });

        expect(html).toMatch(/spa-report__empty[^>]*>\s*No matched protein has InterPro\.\s*</);
        expect(html).not.toContain("<button");
    });
});
