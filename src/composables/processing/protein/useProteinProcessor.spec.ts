import { afterEach, describe, expect, it, vi } from "vitest";
import useProteinProcessor from "./useProteinProcessor";
import { mockFetch, postBodies } from "../../../../tests/unit/fetchMock";
import pept2prot from "../../../../tests/fixtures/api/pept2prot.json";

const API = "https://api.example.org";
const mockPept2prot = (response: unknown) =>
    mockFetch([{ method: "POST", url: `${API}/api/v2/pept2prot`, response }]);

describe("useProteinProcessor", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("requests the proteins with the given settings", async () => {
        const { requests } = mockPept2prot(pept2prot);

        await useProteinProcessor(API).process("MDGTEYIIVK", false, true);

        expect(postBodies(requests)).toEqual([{ input: ["MDGTEYIIVK"], equate_il: false, tryptic: true, extra: true }]);
    });

    it("turns the answer into proteins with a list of references per kind", async () => {
        mockPept2prot([{
            ...pept2prot[0],
            uniprot_id: "P1",
            protein_name: "Co-chaperonin GroES",
            taxon_id: 816,
            ec_references: "2.7.7.6",
            go_references: "GO:0005737 GO:0005524",
            interpro_references: "IPR020818"
        }]);
        const { proteins, process } = useProteinProcessor(API);

        await process("MDGTEYIIVK", true, false);

        expect(proteins.value).toEqual([{
            id: "P1",
            name: "Co-chaperonin GroES",
            databaseType: "Unknown",
            taxonId: 816,
            ecReferences: ["2.7.7.6"],
            goReferences: ["GO:0005737", "GO:0005524"],
            interproReferences: ["IPR020818"]
        }]);
    });

    it("has no proteins after an answer without matches", async () => {
        const { proteins, process } = useProteinProcessor(API);
        mockPept2prot(pept2prot);
        await process("MDGTEYIIVK", true, false);
        expect(proteins.value).toHaveLength(pept2prot.length);

        mockPept2prot([]);
        await process("AAAAAWWWWWK", true, false);

        expect(proteins.value).toEqual([]);
    });
});
