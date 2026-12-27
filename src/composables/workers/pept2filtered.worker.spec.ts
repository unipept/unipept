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

    it("leaves out the peptides of the cRAP filter only when that is on", async () => {
        mockAnswer([answer("AALTER"), answer("LSSPATLNSR", true)]);

        const filtered = await run({ useCrap: true });
        expect([...filtered.peptides.keys()]).toEqual(["AALTER"]);
        expect(filtered.crap).toEqual(["LSSPATLNSR"]);

        const all = await run({ useCrap: false });
        expect([...all.peptides.keys()].sort()).toEqual(["AALTER", "LSSPATLNSR"]);
        expect(all.crap).toEqual([]);
    });

    it("sends the filter", async () => {
        await run({ filter: { filter: FilterType.Taxon, name: "Bacteroides", data: [816] } });

        expect(postBodies(requests)[0]).toMatchObject({ filter: { taxa: [816] } });
    });

    it("sends the given number of requests at once", async () => {
        vi.mocked(fetch).mockImplementation(() => new Promise(() => {}));

        void run({ peptides: ["A", "B", "C", "D"], batchSize: 1, parallelRequests: 3 });

        await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
        expect(fetch).toHaveBeenCalledTimes(3);
    });

    it("sends the batches of the given size", async () => {
        await run({ peptides: ["A", "B", "C"], batchSize: 2 });

        expect(requests).toHaveLength(2);
    });
});
