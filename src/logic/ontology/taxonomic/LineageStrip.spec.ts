import { describe, expect, it } from "vitest";
import NcbiTreeNode from "./NcbiTreeNode";
import { lineageStrip, pluralRank, type LineageTaxon } from "./LineageStrip";

const taxa: LineageTaxon[] = [
    { id: 2, name: "Bacteria", rank: "domain" },
    { id: 1239, name: "Bacillota", rank: "phylum" },
    { id: 572511, name: "Blautia", rank: "genus" },
    { id: 2759, name: "Eukaryota", rank: "domain" }
];
const getTaxon = (id: number) => taxa.find(taxon => taxon.id === id);

const node = (id: number, rank: string, children: NcbiTreeNode[] = []) => {
    const result = new NcbiTreeNode(id, `taxon ${id}`, rank);
    children.forEach(child => result.addChild(child));
    return result;
};

// root > Bacteria > Bacillota > Blautia > three species
const blautiaTree = () => node(1, "no rank", [
    node(2, "domain", [node(1239, "phylum", [node(572511, "genus", [
        node(10, "species"), node(11, "species"), node(12, "species")
    ])])])
]);

describe("lineageStrip", () => {
    it("has a step for each shared rank, ends with the LCA, and counts the taxa below it", () => {
        const strip = lineageStrip([2, null, 1239, null, 572511, null], 572511, getTaxon, blautiaTree());

        expect(strip.steps.map(step => [step.name, step.rank, step.lca])).toEqual([
            ["Bacteria", "domain", false],
            ["Bacillota", "phylum", false],
            ["Blautia", "genus", true]
        ]);
        expect(strip.below).toEqual({ count: 3, label: "species" });
    });

    it("has only the root step when the LCA is the root", () => {
        const tree = node(1, "no rank", [node(2, "domain"), node(2759, "domain")]);

        const strip = lineageStrip([], 1, getTaxon, tree);

        expect(strip.steps).toEqual([{ id: 1, name: "root", rank: "no shared rank", lca: true }]);
        expect(strip.below).toEqual({ count: 2, label: "domains" });
    });

    it("has nothing below the LCA when all proteins are from that taxon", () => {
        const tree = node(1, "no rank", [node(2, "domain", [node(1239, "phylum", [node(572511, "genus")])])]);

        expect(lineageStrip([2, 1239, 572511], 572511, getTaxon, tree).below).toBeUndefined();
    });

    it("says taxa when the taxa below the LCA have different ranks", () => {
        const tree = node(1, "no rank", [node(2, "domain", [node(20, "phylum"), node(21, "no rank")])]);

        expect(lineageStrip([2], 2, getTaxon, tree).below).toEqual({ count: 2, label: "taxa" });
    });

    it("uses the singular for one taxon below the LCA", () => {
        const tree = node(1, "no rank", [node(2, "domain", [node(20, "phylum")]), node(2759, "domain", [node(21, "no rank")])]);

        expect(lineageStrip([2], 2, getTaxon, tree).below).toEqual({ count: 1, label: "phylum" });
        expect(lineageStrip([2759], 2759, getTaxon, tree).below).toEqual({ count: 1, label: "taxon" });
    });

    it("leaves out taxa that are not in the ontology", () => {
        const strip = lineageStrip([2, 999, 572511], 572511, getTaxon, undefined);

        expect(strip.steps.map(step => step.name)).toEqual(["Bacteria", "Blautia"]);
        expect(strip.below).toBeUndefined();
    });
});

describe("pluralRank", () => {
    it.each([
        ["species", "species"],
        ["subspecies", "subspecies"],
        ["genus", "genera"],
        ["subgenus", "subgenera"],
        ["family", "families"],
        ["superfamily", "superfamilies"],
        ["phylum", "phyla"],
        ["class", "classes"],
        ["order", "orders"],
        ["domain", "domains"],
        ["kingdom", "kingdoms"],
        ["strain", "strains"],
        ["species group", "species groups"],
        ["forma", "formae"],
        ["varietas", "varietates"]
    ])("%s becomes %s", (rank, plural) => {
        expect(pluralRank(rank)).toBe(plural);
    });
});
