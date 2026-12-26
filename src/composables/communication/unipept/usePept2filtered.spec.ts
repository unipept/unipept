import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShareableMap } from "shared-memory-datastructures";
import PeptideData from "@/logic/ontology/peptides/PeptideData";
import PeptideDataSerializer from "@/logic/ontology/peptides/PeptideDataSerializer";
import { peptideData } from "../../../../tests/unit/peptideData";
import usePept2filtered from "./usePept2filtered";

const { post } = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("@/composables/workers/pept2filtered.worker.ts?worker&inline", () => ({ default: class {} }));
vi.mock("@/composables/useAsyncWebWorker", () => ({ default: () => ({ post }) }));

const output = (peptide: string, crapFilteredPeptides: string[] = []) => {
    const map = new ShareableMap<string, PeptideData>({ serializer: new PeptideDataSerializer() });
    map.set(peptide, peptideData({ lca: 816 }));
    return { peptToDataTransferable: map.toTransferableState(), crapFilteredPeptides };
};

describe("usePept2filtered", () => {
    beforeEach(() => {
        post.mockReset();
        post.mockResolvedValue(output("AALTER", ["LSSPATLNSR"]));
    });

    it("gives the settings to the worker, without tryptic unless it is asked", async () => {
        const { process } = usePept2filtered("https://api.example.org", 10, 3);

        await process(["AALTER"], true, false, undefined, true);
        await process(["AALTER"], false, true, undefined);

        const shared = { peptides: ["AALTER"], filter: undefined, baseUrl: "https://api.example.org", batchSize: 10, parallelRequests: 3 };
        expect(post).toHaveBeenNthCalledWith(1, { ...shared, equate: true, useCrap: false, tryptic: true });
        expect(post).toHaveBeenNthCalledWith(2, { ...shared, equate: false, useCrap: true, tryptic: false });
    });

    it("returns the data of the peptides and the peptides of the cRAP filter", async () => {
        const { peptideData: data, crapFilteredPeptides, process } = usePept2filtered();

        await process(["AALTER"], true, true, undefined);

        expect(data.value!.get("AALTER")!.lca).toBe(816);
        expect(crapFilteredPeptides.value).toEqual(["LSSPATLNSR"]);
    });

    it("rejects when the worker fails and keeps the earlier data", async () => {
        const { peptideData: data, process } = usePept2filtered();
        await process(["AALTER"], true, false, undefined);
        post.mockRejectedValueOnce("Request failed: 500");

        await expect(process(["MDGTEYIIVK"], true, false, undefined)).rejects.toBe("Request failed: 500");

        expect([...data.value!.keys()]).toEqual(["AALTER"]);
    });
});
