// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { names, type Page, rowNames } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../../tests/unit/reportFakes";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import type Protein from "@/logic/ontology/proteins/Protein";
import MatchedProteinList from "./MatchedProteinList.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));

const taxa = [new NcbiTaxon(89014, "Blautia difficilis", "species", [])];
const functions = [
    { code: "GO:0005524", name: "ATP binding", namespace: GoNamespace.MolecularFunction },
    { code: "GO:0006457", name: "protein folding", namespace: GoNamespace.BiologicalProcess },
    { code: "IPR:IPR020818", name: "GroES chaperonin family", namespace: InterproNamespace.Family }
];
/** The number of matched proteins with each annotation: protein folding is on more proteins than ATP binding. */
const annotations = { "GO:0005524": 1, "GO:0006457": 2, "EC:1.1.1.5": 2, "IPR:IPR020818": 2 };

const GROEL = fakeProtein("P9", 89014, {
    name: "Chaperonin GroEL", goReferences: ["GO:0005524", "GO:0006457", "GO:0099999"], interproReferences: ["IPR:IPR020818"]
});
const plain = (count: number) => Array.from({ length: count }, (_, i) => fakeProtein(`Q${i}`, 7));

const mountList = (proteins: Protein[] = [...plain(3), GROEL], filter = "") => {
    const pinia = ontologyWith({ taxa, functions });
    return mountComponent(MatchedProteinList, { assay: fakePeptideAssay({ proteins, data: { annotations } }), filter }, {}, [pinia]);
};

/** Opens or closes the annotations of a protein. */
const toggle = (page: Page, id: string) => page.get(`[aria-label="Annotations of ${id}"]`).trigger("click");
/** The open annotations of a kind, by its title. */
const kind = (page: Page, title: string) => page.findAll(".matched-proteins__details section").find(part => part.get("h3").text() === title)!;
const lines = (part: Page) => part.findAll("li").map(line => line.text().replace(/\s+/g, " "));

describe("MatchedProteinList", () => {
    it("lists the proteins with the most annotations first, with their link, organism and tags", async () => {
        const { page } = await mountList();

        expect(rowNames(page)).toEqual(["Chaperonin GroEL", "Protein Q0", "Protein Q1", "Protein Q2"]);
        const [first, second] = page.findAll(".docs-row__meta");
        expect(first.get("a").attributes("href")).toBe("https://www.uniprot.org/uniprot/P9");
        expect(first.text().replace(/\s+/g, " ")).toBe("P9 · Blautia difficilis");
        // The organism of Q0 is not in the ontology
        expect(second.text()).toBe("Q0");
        expect(names(page, "[role=img]").slice(0, 6))
            .toEqual(["3 GO terms", "No EC numbers", "1 InterPro entry", "No GO terms", "No EC numbers", "No InterPro entries"]);
        expect(page.findAll(".matched-proteins__tag--none").slice(0, 4).map(tag => tag.text())).toEqual(["EC", "GO", "EC", "IPR"]);
    });

    it.each([
        ["the ID", "p9"],
        ["the name", "groel"],
        ["the organism", "difficilis"],
        ["the name of an annotation", "ATP bind"],
        ["the code of a GO term", "GO:0006457"],
        ["the code of an InterPro entry on the page", "IPR:020818"],
        ["the code of an InterPro entry in the data", "IPR:IPR020818"]
    ])("finds a protein by %s", async (_, filter) => {
        expect(rowNames((await mountList(undefined, filter)).page)).toEqual(["Chaperonin GroEL"]);
    });

    it("shows all proteins for a filter of spaces, and a line when nothing matches", async () => {
        const { page, props } = await mountList(undefined, "  ");
        expect(rowNames(page)).toHaveLength(4);

        props.filter = "kinase";
        await flushPromises();
        expect(page.get(".matched-proteins__empty").text()).toBe('No UniProt entry matches "kinase"');
    });

    it("shows five proteins per page, and starts again at the first page for another filter", async () => {
        const { page, props } = await mountList(plain(12));
        await page.get('[aria-label="Next page"]').trigger("click");
        expect(rowNames(page)[0]).toBe("Protein Q5");

        props.filter = "Q";
        await flushPromises();
        expect(page.get(".control-pager__range").text()).toBe("1–5 of 12");
        expect(rowNames(page)[0]).toBe("Protein Q0");
    });

    it("opens and closes the annotations of a protein, those of the most proteins first, with their number of proteins", async () => {
        const { page } = await mountList();
        const button = page.get('[aria-label="Annotations of P9"]');
        expect(button.attributes("aria-expanded")).toBe("false");

        await toggle(page, "P9");

        expect(button.attributes("aria-expanded")).toBe("true");
        expect(page.find(`[id="${button.attributes("aria-controls")}"]`).exists()).toBe(true);
        expect(lines(kind(page, "GO terms"))).toEqual([
            "GO:0006457 protein folding biological process · 2 of 4 proteins",
            "GO:0005524 ATP binding molecular function · 1 of 4 proteins",
            // Without a definition and outside the functional data, only the code
            "GO:0099999"
        ]);
        expect(lines(kind(page, "InterPro"))).toEqual(["IPR:020818 GroES chaperonin family family · 2 of 4 proteins"]);
        expect(kind(page, "InterPro").get("a").attributes("href")).toMatch(/interpro.*IPR020818/);
        expect(kind(page, "EC numbers").text()).toMatch(/None$/);

        await toggle(page, "P9");

        expect(button.attributes("aria-expanded")).toBe("false");
        expect(page.find(".matched-proteins__details").exists()).toBe(false);
    });

    it("shows the first five annotations of a kind and the others on request, per kind and per protein", async () => {
        const many = (id: string) => fakeProtein(id, 7, {
            goReferences: Array.from({ length: 8 }, (_, i) => `GO:000000${i}`), ecReferences: Array.from({ length: 6 }, (_, i) => `EC:1.1.1.${i}`)
        });
        const { page } = await mountList([many("A"), many("B")]);
        await toggle(page, "A");
        await toggle(page, "B");
        const shown = () => page.findAll(".matched-proteins__annotations").map(list => list.findAll("li").length);
        expect(shown()).toEqual([5, 5, 5, 5]);
        // The sixth EC number of the data is on the most proteins
        expect(lines(kind(page, "EC numbers"))[0]).toBe("EC:1.1.1.5 2 of 2 proteins");

        const more = page.get(".matched-proteins__more");
        expect(more.text()).toBe("Show 3 more");
        expect(more.attributes("aria-expanded")).toBe("false");
        await more.trigger("click");
        expect(shown()).toEqual([8, 5, 5, 5]);
        expect(more.text()).toBe("Show fewer");
        expect(more.attributes("aria-expanded")).toBe("true");
        await more.trigger("click");
        expect(shown()).toEqual([5, 5, 5, 5]);

        // A protein that is closed and opened again starts with the first annotations
        await more.trigger("click");
        await toggle(page, "A");
        await toggle(page, "A");
        expect(shown()).toEqual([5, 5, 5, 5]);
    });

    it("keeps a protein open while a filter hides it", async () => {
        const { page, props } = await mountList();
        await toggle(page, "P9");

        props.filter = "Q1";
        await flushPromises();
        expect(page.find(".matched-proteins__details").exists()).toBe(false);

        props.filter = "";
        await flushPromises();
        expect(page.find(".matched-proteins__details").exists()).toBe(true);
    });
});
