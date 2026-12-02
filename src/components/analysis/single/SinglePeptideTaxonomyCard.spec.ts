import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../tests/unit/reportFakes";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import SinglePeptideTaxonomyCard from "./SinglePeptideTaxonomyCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const taxa = [new NcbiTaxon(572511, "Blautia", "genus", []), new NcbiTaxon(1, "root", "no rank", [])];
const proteins = [fakeProtein("P1", 89014), fakeProtein("P2", 89014), fakeProtein("P3", 1121115), fakeProtein("P4", 1550024)];

describe("SinglePeptideTaxonomyCard", () => {
    it("names the proteins, the organisms and the lowest common ancestor", async () => {
        const assay = fakePeptideAssay({ proteins, lca: 572511 });
        const html = await renderComponent(SinglePeptideTaxonomyCard, { assay }, {}, [ontologyWith({ taxa })]);

        expect(html).toMatch(/<h2 id="taxonomy"[^>]*>Taxonomy<\/h2>/);
        expect(html).toContain("4 proteins in 3 organisms, all in the genus Blautia");
    });

    it("starts on the icicle, with its instructions and the downloads of the lineage table and the image", async () => {
        const html = await renderComponent(SinglePeptideTaxonomyCard, { assay: fakePeptideAssay({ proteins }) }, {}, [ontologyWith({ taxa })]);

        expect([...html.matchAll(/<button type="button" class="([^"]*)"[^>]*value="(icicle|tree)"/g)].map(m => [m[2], m[1].includes("v-btn--active")]))
            .toEqual([["icicle", true], ["tree", false]]);
        for (const label of ["Download the lineage table", "Download as image", "Reset the view", "Fullscreen"]) {
            expect(html).toContain(`aria-label="${label}"`);
        }
        expect(html).toMatch(/spa-section__footer[^>]*>(<!--\[-->)*\s*Click a cell to zoom in. Click the first column or right-click to zoom out./);
        // The root has no rank, so the line names no ancestor
        expect(html).toContain("4 proteins in 3 organisms<");
    });

    it("counts more proteins than the first ones when the API cut them off", async () => {
        const assay = fakePeptideAssay({ proteins, data: { cutoffUsed: true } });
        const html = await renderComponent(SinglePeptideTaxonomyCard, { assay }, {}, [ontologyWith({ taxa })]);

        expect(html).toContain("More than 4 proteins in 3 organisms");
    });
});
