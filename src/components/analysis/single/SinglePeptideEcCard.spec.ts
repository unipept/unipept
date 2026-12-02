import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { fakePeptideAssay } from "../../../../tests/unit/analysisFakes";
import { annotation, termRow } from "../../../../tests/unit/reportFakes";
import SinglePeptideEcCard from "./SinglePeptideEcCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const ec = (rows = [termRow("EC:1.1.1.1", "alcohol dehydrogenase", "oxidoreductases", 19)], annotated = 19) =>
    annotation("ec-numbers", "EC numbers", ["number", "numbers"], rows, annotated);

describe("SinglePeptideEcCard", () => {
    it("shows the numbers as a table with a switch to the tree, a filter and the table download", async () => {
        const assay = fakePeptideAssay({ ecCounts: { "EC:1.1.1.1": 1 } });
        const html = await renderComponent(SinglePeptideEcCard, { annotation: ec(), assay });

        expect(html).toMatch(/<h3 id="ec-numbers"[^>]*>EC numbers<\/h3>/);
        expect(html).toContain("19 proteins · 1 number");
        expect([...html.matchAll(/<button type="button" class="([^"]*)"[^>]*value="(table|tree)"/g)].map(m => [m[2], m[1].includes("v-btn--active")]))
            .toEqual([["table", true], ["tree", false]]);
        expect(html).toMatch(/<strong[^>]*>alcohol dehydrogenase<\/strong>/);
        expect(html).toContain('aria-label="Filter the EC numbers"');
        expect(html).toContain('aria-label="Download the table"');
        expect(html).not.toContain('aria-label="Download as image"');
        expect(html).not.toContain("spa-section__footer");
    });

    it("shows only the line without controls when no matched protein has an EC number", async () => {
        const html = await renderComponent(SinglePeptideEcCard, { annotation: ec([], 0), assay: fakePeptideAssay({}) });

        expect(html).toMatch(/spa-report__empty[^>]*>\s*No matched protein has EC numbers\.\s*</);
        expect(html).not.toContain("<button");
    });
});
