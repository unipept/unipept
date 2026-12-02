import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { annotation, termRow } from "../../../../tests/unit/reportFakes";
import SinglePeptideGoCard from "./SinglePeptideGoCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));
// The QuickGO charts come from a web worker, which the test environment has not; the chart shows its loading state.
vi.mock("@/composables/communication/quick-go/useQuickGo", () => ({ default: () => ({ process: () => new Promise(() => {}) }) }));
// The dialog of the chart follows the size of the window.
vi.stubGlobal("window", new EventTarget());

const rows = [
    ...Array.from({ length: 6 }, (_, i) => termRow(`GO:000000${i}`, `function ${i}`, "molecular function", 10 - i)),
    termRow("GO:0000100", "component 1", "cellular component", 2)
];
const go = (terms = rows, annotated = 3) => annotation("go-terms", "GO terms", ["term", "terms"], terms, annotated);
const segments = (html: string) => [...html.matchAll(/<button type="button" class="([^"]*)"[^>]*value="([^"]+)"/g)]
    .map(m => [m[2], m[1].includes("v-btn--active")]);

describe("SinglePeptideGoCard", () => {
    it("shows the counts and starts on the first namespace with terms", async () => {
        const html = await renderComponent(SinglePeptideGoCard, { annotation: go(), peptide: "AALTER" });

        expect(html).toMatch(/<h3 id="go-terms"[^>]*>GO terms<\/h3>/);
        expect(html).toContain("3 proteins · 7 terms");
        expect(segments(html)).toEqual([
            ["biological process", false],
            ["cellular component", false],
            ["molecular function", false]
        ].map(([value]) => [value, value === "cellular component"]));
        expect(html).toMatch(/Biological process <b class="control-switch__count"[^>]*>0<\/b>/);
    });

    it("shows five terms of a namespace per page, the filter, the download and the QuickGO chart", async () => {
        const html = await renderComponent(SinglePeptideGoCard, {
            annotation: go(rows.filter(row => row.namespace === "molecular function")), peptide: "AALTER"
        });

        expect([...html.matchAll(/<strong[^>]*>(function \d)<\/strong>/g)].map(m => m[1]))
            .toEqual(["function 0", "function 1", "function 2", "function 3", "function 4"]);
        expect(html).toMatch(/control-pager__range[^>]*>1–5 of 6</);
        expect(html).toContain('aria-label="Filter the GO terms"');
        expect(html).toContain('aria-label="Download the table"');
        expect(html).toContain('aria-label="Enlarge the QuickGO chart"');
    });

    it("shows only the line without controls when no matched protein has a GO term", async () => {
        const html = await renderComponent(SinglePeptideGoCard, { annotation: go([], 0), peptide: "AALTER" });

        expect(html).toMatch(/spa-report__empty[^>]*>\s*No matched protein has GO terms\.\s*</);
        expect(html).not.toContain("spa-section__actions");
        expect(html).not.toContain("QuickGO");
    });
});
