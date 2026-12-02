import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../tests/unit/reportFakes";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import SinglePeptideHeader from "./SinglePeptideHeader.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const taxa = [
    new NcbiTaxon(2, "Bacteria", "domain", []),
    new NcbiTaxon(1239, "Bacillota", "phylum", []),
    new NcbiTaxon(572511, "Blautia", "genus", [])
];
const proteins = [fakeProtein("P1", 89014), fakeProtein("P2", 89014), fakeProtein("P3", 1121115)];
const fact = (html: string, label: string) =>
    html.match(new RegExp(`<dt[^>]*>${label}</dt>\\s*<dd[^>]*>([\\s\\S]*?)</dd>`))?.[1].replace(/<!--[^>]*-->/g, "").replace(/\s+/g, " ").trim();

describe("SinglePeptideHeader", () => {
    it("shows the facts of the result, with a link to the lowest common ancestor", async () => {
        const assay = fakePeptideAssay({
            proteins, lca: 572511, commonLineage: [2, null, 1239, 572511], data: { proteinCounts: { all: 2, EC: 0, GO: 2, IPR: 1 } }
        });
        const html = await renderComponent(SinglePeptideHeader, { assay }, {}, [ontologyWith({ taxa })]);

        expect(fact(html, "Lowest common ancestor")).toMatch(/<a href="https:\/\/www.ncbi.nlm.nih.gov\/[^"]*id=572511"[^>]*>Blautia<\/a><span[^>]*>genus<\/span>/);
        expect(fact(html, "UniProt entries")).toBe("3");
        expect(fact(html, "Organisms")).toBe("2");
        expect(fact(html, "Annotated proteins")).toBe("2 of 3");
        expect(html).not.toContain("Not all matched proteins");
        // The lineage lists the ranks down to the lowest common ancestor
        expect([...html.matchAll(/spa-lineage__label[^>]*>([^<]+)<\/span><a[^>]*>([^<]+)</g)].map(m => [m[1], m[2]]))
            .toEqual([["domain", "Bacteria"], ["phylum", "Bacillota"], ["genus · LCA", "Blautia"]]);
    });

    it("warns about the limit of the API and names the root without a link", async () => {
        const assay = fakePeptideAssay({ proteins, lca: 1, data: { cutoffUsed: true } });
        const html = await renderComponent(SinglePeptideHeader, { assay }, {}, [ontologyWith({ taxa })]);

        expect(html).toMatch(/<div class="docs-callout warning custom-block"[^>]*><p class="custom-block-title"[^>]*>Not all matched proteins<\/p>/);
        expect(html).toContain("The results below use the first 3 matched proteins");
        expect(fact(html, "Lowest common ancestor")).toBe("root");
        expect(fact(html, "UniProt entries")).toBe("&gt; 3");
    });
});
