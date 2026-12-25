import { beforeEach, describe, expect, it, vi } from "vitest";

/** Taxa as the API gives them: a lineage of ids, with null for a rank without taxon and a negative id for an invalid one. */
const TAXA: Record<number, { id: number, name: string, rank: string, lineage: (number | null)[] }> = {
    1: { id: 1, name: "root", rank: "no rank", lineage: [] },
    2: { id: 2, name: "Bacteria", rank: "domain", lineage: [2] },
    10: { id: 10, name: "Genus", rank: "genus", lineage: [2, null, -5, 10] },
    5: { id: 5, name: "Phylum", rank: "phylum", lineage: [2, 5] },
    11: { id: 11, name: "Species A", rank: "species", lineage: [2, null, -5, 10, 11] },
    12: { id: 12, name: "Species B", rank: "species", lineage: [2, null, 5, 10, 12] }
};

const lookups: number[][] = [];

vi.mock("@/logic/communicators/unipept/taxonomic/NcbiResponseCommunicator", () => ({
    default: class {
        async getResponses(ids: number[]) {
            lookups.push([...ids]);
            return ids.filter(id => TAXA[id]).map(id => TAXA[id]);
        }
    }
}));

const { default: useNcbiOntology } = await import("./useNcbiOntology");

/** The ontology after the updates, as id and name, to compare two ontologies. */
const contents = (ontology: Map<number, { name: string }>) =>
    [...ontology.entries()].map(([id, taxon]) => [id, taxon.name]).sort((a, b) => Number(a[0]) - Number(b[0]));

describe("useNcbiOntology", () => {
    beforeEach(() => {
        lookups.length = 0;
    });

    it("looks up each taxon and each taxon of the lineages once", async () => {
        const { ontology, update } = useNcbiOntology();

        await update([11, 12, 11, 12, 11]);

        expect(lookups).toEqual([[11, 12], [2, 5, 10]]);
        expect(contents(ontology)).toEqual([[2, "Bacteria"], [5, "Phylum"], [10, "Genus"], [11, "Species A"], [12, "Species B"]]);
    });

    it("does not look up taxa that are in the ontology", async () => {
        const { update } = useNcbiOntology();
        await update([10], false);
        lookups.length = 0;

        await update([10, 11]);

        expect(lookups).toEqual([[11], [2, 5]]);
    });

    it("does not look up anything when all taxa are known", async () => {
        const { update } = useNcbiOntology();
        await update([2, 5], false);
        lookups.length = 0;

        await update([2, 2, 5]);

        expect(lookups).toEqual([]);
    });

    it("gives the same ontology for an input with and without repeated ids", async () => {
        const repeated = useNcbiOntology();
        const unique = useNcbiOntology();

        await repeated.update([12, 11, 12, 1, 11, 1]);
        await unique.update([12, 11, 1]);

        expect(contents(repeated.ontology)).toEqual(contents(unique.ontology));
        expect(repeated.ontology.size).toBe(6);
    });
});
