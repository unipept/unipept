import { describe, expect, it, vi } from "vitest";
import { ShareableMap } from "shared-memory-datastructures";
import CountTable from "@/logic/processors/CountTable";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";

/** Rice with two groups, which have no rank and so are not in their own lineage, and yeast. -1 is an unknown rank. */
const TAXA = [
    new NcbiTaxon(2759, "Eukaryota", "domain", [2759]),
    new NcbiTaxon(4530, "Oryza sativa", "species", [2759, null as unknown as number, 4530]),
    new NcbiTaxon(39947, "Oryza sativa Japonica Group", "no rank", [2759, null as unknown as number, 4530]),
    new NcbiTaxon(39946, "Oryza sativa Indica Group", "no rank", [2759, -1, 4530]),
    new NcbiTaxon(4932, "Saccharomyces cerevisiae", "species", [2759, 4932])
];

vi.mock("@/store/OntologyStore", () => ({
    default: () => ({ getNcbiDefinition: (id: number) => TAXA.find(taxon => taxon.id === id) })
}));

import useNcbiTreeProcessor from "./useNcbiTreeProcessor";

const treeOf = (counts: [number, number][]) => {
    const table = new ShareableMap<number, number>();
    counts.forEach(([id, count]) => table.set(id, count));
    const { root, nodes, process } = useNcbiTreeProcessor();
    process(new CountTable(table));
    return { root: root.value, node: (id: number) => nodes.value.get(id) };
};

describe("useNcbiTreeProcessor", () => {
    it("adds the counts of taxa that end in the same node", () => {
        const { root, node } = treeOf([[39947, 12], [39946, 5], [4530, 1]]);

        expect(node(4530)).toMatchObject({ selfCount: 18, count: 18, children: [] });
        expect(root.count).toBe(18);
    });

    it("gives each ancestor the counts below it, without a node for a rank that is not known", () => {
        const { root, node } = treeOf([[39947, 12], [4932, 3], [2759, 2]]);

        expect(root.children.map(child => child.id)).toEqual([2759]);
        expect(node(2759)).toMatchObject({ selfCount: 2, count: 17 });
        expect(node(2759)?.children.map(child => [child.name, child.count])).toEqual([
            ["Oryza sativa", 12],
            ["Saccharomyces cerevisiae", 3]
        ]);
    });

    it("leaves out a taxon without a definition", () => {
        expect(treeOf([[4932, 3], [99, 7]]).root.count).toBe(3);
    });
});
