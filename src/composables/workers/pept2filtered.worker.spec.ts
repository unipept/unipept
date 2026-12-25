import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareableMap } from "shared-memory-datastructures";
import type { Pept2filteredData, Pept2filteredWorkerOutput } from "@/composables/communication/unipept/usePept2filtered";
import PeptideData from "@/logic/ontology/peptides/PeptideData";
import PeptideDataSerializer from "@/logic/ontology/peptides/PeptideDataSerializer";
import { FilterType } from "@/store/CustomFilterStore";
import { mockFetch, postBodies } from "../../../tests/unit/fetchMock";

const API = "https://api.example.org";
const answer = (sequence: string, crap = false) => ({
    sequence, lca: 816, lineage: [2], taxa: [816], crap_filtered: crap,
    fa: { counts: { all: 1, EC: 0, GO: 1, IPR: 0 }, data: { "GO:0005524": 1 } }
});

/** Runs the worker in this thread and returns what it posts back. */
const run = async (data: Partial<Pept2filteredData>) => {
    const scope: { onmessage?: (event: { data: Pept2filteredData }) => Promise<void>, postMessage: ReturnType<typeof vi.fn> } =
        { postMessage: vi.fn() };
    vi.stubGlobal("self", scope);
    vi.resetModules();
    await import("./pept2filtered.worker");
    await scope.onmessage!({ data: {
        peptides: ["AALTER"], equate: true, tryptic: false, useCrap: false, filter: undefined,
        baseUrl: API, batchSize: 2, parallelRequests: 2, ...data
    } });
    const output = scope.postMessage.mock.calls[0][0] as Pept2filteredWorkerOutput;
    return {
        peptides: ShareableMap.fromTransferableState<string, PeptideData>(
            output.peptToDataTransferable, { serializer: new PeptideDataSerializer() }
        ),
        crap: output.crapFilteredPeptides
    };
};

describe("pept2filtered worker", () => {
    let requests: ReturnType<typeof mockFetch>["requests"];
    const mockAnswer = (peptides: unknown[]) => {
        ({ requests } = mockFetch([{ method: "POST", url: `${API}/mpa/pept2data`, response: { peptides } }]));
    };

    beforeEach(() => mockAnswer([answer("AALTER")]));
    afterEach(() => vi.unstubAllGlobals());

    it.each([true, false])("sends the settings, with tryptic %s", async tryptic => {
        await run({ tryptic });

        expect(postBodies(requests)).toEqual([{ peptides: ["AALTER"], equate_il: true, tryptic, report_taxa: true }]);
    });

    it("splits the peptides in batches and puts all answers in one map", async () => {
        mockAnswer([answer("AALTER"), answer("MDGTEYIIVK")]);

        const { peptides } = await run({ peptides: ["A", "B", "C", "D", "E"] });

        expect(postBodies(requests).map(body => (body as { peptides: string[] }).peptides))
            .toEqual([["A", "B"], ["C", "D"], ["E"]]);
        expect([...peptides.keys()].sort()).toEqual(["AALTER", "MDGTEYIIVK"]);
        expect(peptides.get("AALTER")!.lca).toBe(816);
    });

    it("leaves out the peptides of the cRAP filter only when that is on", async () => {
        mockAnswer([answer("AALTER"), answer("LSSPATLNSR", true)]);

        const filtered = await run({ useCrap: true });
        expect([...filtered.peptides.keys()]).toEqual(["AALTER"]);
        expect(filtered.crap).toEqual(["LSSPATLNSR"]);

        const all = await run({ useCrap: false });
        expect([...all.peptides.keys()].sort()).toEqual(["AALTER", "LSSPATLNSR"]);
        expect(all.crap).toEqual([]);
    });

    it.each([
        [FilterType.Taxon, [816], { filter: { taxa: [816] } }],
        [FilterType.Proteome, ["UP000005640"], { filter: { proteomes: ["UP000005640"] } }],
        [FilterType.Protein, ["P12345"], { filter: { proteins: ["P12345"] } }],
        [FilterType.UniProtKB, [], {}]
    ])("sends the filter %s", async (filter, data, expected) => {
        await run({ filter: { filter, data } as Pept2filteredData["filter"] });

        const { filter: sent } = postBodies(requests)[0] as { filter?: unknown };
        expect(sent === undefined ? {} : { filter: sent }).toEqual(expected);
    });
});
