// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import mountComponent from "../../../../../tests/unit/mountComponent";
import { routerAt } from "../../../../../tests/unit/renderComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../../tests/unit/reportFakes";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import NcbiTreeNode from "@/logic/ontology/taxonomic/NcbiTreeNode";
import SinglePeptideHeader from "./SinglePeptideHeader.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));

const taxa = [
    new NcbiTaxon(1, "root", "no rank", []),
    new NcbiTaxon(2, "Bacteria", "domain", []),
    new NcbiTaxon(1239, "Bacillota", "phylum", []),
    new NcbiTaxon(572511, "Blautia", "genus", [])
];
const proteins = [fakeProtein("P1", 89014), fakeProtein("P2", 89014), fakeProtein("P3", 1121115)];

const mountHeader = async (assay: Parameters<typeof fakePeptideAssay>[0]) => {
    const { page } = await mountComponent(
        SinglePeptideHeader,
        { assay: fakePeptideAssay({ proteins, ...assay }) },
        {},
        [ontologyWith({ taxa }), await routerAt("/spa/MDGTEYIIVK?equate=true")]
    );
    /** The value of a fact, by its label. */
    const fact = (label: string) => page.findAll("dt").find(term => term.text() === label)!.element.parentElement!.querySelector("dd")!;
    return { page, fact, text: (label: string) => fact(label).textContent!.replace(/\s+/g, " ").trim() };
};

describe("SinglePeptideHeader", () => {
    it("shows the facts of the result, with a link to the lowest common ancestor", async () => {
        const { page, fact, text } = await mountHeader({
            data: { lca: 572511, lineage: [2, null, 1239, 572511], proteinCounts: { all: 2, EC: 0, GO: 1, IPR: 1 } }
        });

        expect(fact("Lowest common ancestor").querySelector("a")!.href).toMatch(/^https:\/\/www\.ncbi\.nlm\.nih\.gov\/.*id=572511$/);
        expect(text("Lowest common ancestor")).toMatch(/^Blautia ?genus$/);
        expect(text("UniProt entries")).toBe("3");
        expect(text("Organisms")).toBe("2");
        expect(text("Annotated proteins")).toBe("2 of 3");
        expect(page.text()).not.toContain("Not all matched proteins");
    });

    it("lists the ranks down to the lowest common ancestor, and links to the taxa below it", async () => {
        const blautia = new NcbiTreeNode(572511, "Blautia", "genus");
        [89014, 1121115].forEach(id => blautia.addChild(new NcbiTreeNode(id, `species ${id}`, "species")));
        const { page } = await mountHeader({ data: { lca: 572511, lineage: [2, null, 1239, 572511] }, ncbiTree: blautia });

        expect(page.findAll(".spa-lineage li").map(step => [step.get(".spa-lineage__label").text(), step.get("a").text()])).toEqual([
            ["domain", "Bacteria"], ["phylum", "Bacillota"], ["genus · LCA", "Blautia"], ["Below the LCA", "2 species"]
        ]);
        const label = page.findAll("dt").find(term => term.text() === "Lineage")!;
        expect(page.get(".spa-lineage").attributes("aria-labelledby")).toBe(label.attributes("id"));
        expect(page.findAll(".spa-lineage a[target]").map(link => link.attributes("href")!.match(/id=(\d+)$/)![1])).toEqual(["2", "1239", "572511"]);
        expect(page.findAll(".spa-lineage__step--lca").map(step => step.get("a").text())).toEqual(["Blautia"]);
        expect(page.get(".spa-lineage li:last-child a").attributes("href")).toBe("/spa/MDGTEYIIVK?equate=true#taxonomy");
    });

    it("warns about the limit of the API and names the root without a link", async () => {
        const { page, fact, text } = await mountHeader({ data: { cutoffUsed: true } });

        expect(page.get(".custom-block-title").text()).toBe("Not all matched proteins");
        expect(page.text()).toMatch(/The results below use the first\s+3 matched proteins/);
        expect(text("Lowest common ancestor")).toBe("root");
        expect(fact("Lowest common ancestor").querySelector("a")).toBeNull();
        expect(text("UniProt entries")).toBe("> 3");
        expect(page.findAll(".spa-lineage a")).toHaveLength(0);
    });
});
