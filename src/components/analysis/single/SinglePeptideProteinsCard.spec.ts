import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../tests/unit/reportFakes";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import SinglePeptideProteinsCard from "./SinglePeptideProteinsCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const taxa = [new NcbiTaxon(89014, "Blautia difficilis", "species", [])];
const plugins = () => [ontologyWith({ taxa, functions: [{ code: "GO:0005524", name: "ATP binding", namespace: GoNamespace.MolecularFunction }] })];
const proteins = (count: number) => Array.from({ length: count }, (_, i) => fakeProtein(`P${i}`, 89014, {
    goReferences: i === 3 ? ["GO:0005524", "GO:0006457"] : []
}));

describe("SinglePeptideProteinsCard", () => {
    it("lists the proteins with the most annotations first, with their tags, a filter and the download", async () => {
        const html = await renderComponent(SinglePeptideProteinsCard, { assay: fakePeptideAssay({ proteins: proteins(4) }) }, {}, plugins());

        expect(html).toMatch(/<h2 id="proteins"[^>]*>Matched proteins<\/h2>/);
        expect(html).toContain("4 UniProt entries");
        expect([...html.matchAll(/<strong[^>]*>Protein (P\d)<\/strong>/g)].map(m => m[1])).toEqual(["P3", "P0", "P1", "P2"]);
        expect(html).toMatch(/role="img"[^>]*aria-label="2 GO terms"[^>]*>\s*GO 2\s*</);
        expect(html).toContain("Blautia difficilis");
        expect(html).toContain('aria-label="Filter the matched proteins"');
        expect(html).toContain('aria-label="Download the table"');
        expect(html).not.toContain("Next page");
    });

    it("shows five proteins per page", async () => {
        const html = await renderComponent(SinglePeptideProteinsCard, { assay: fakePeptideAssay({ proteins: proteins(12) }) }, {}, plugins());

        expect(html.match(/<strong[^>]*>Protein P\d+<\/strong>/g)).toHaveLength(5);
        expect(html).toMatch(/control-pager__range[^>]*>1–5 of 12</);
    });
});
