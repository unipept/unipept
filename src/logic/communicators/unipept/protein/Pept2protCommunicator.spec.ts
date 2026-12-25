import { afterEach, describe, expect, it, vi } from "vitest";
import Pept2protCommunicator from "./Pept2protCommunicator";
import { mockFetch, postBodies, type MockRoute } from "../../../../../tests/unit/fetchMock";
import pept2prot from "../../../../../tests/fixtures/api/pept2prot.json";

const API = "https://api.example.org";
const pept2protRoute = (response: unknown = pept2prot): MockRoute =>
    ({ method: "POST", url: `${API}/api/v2/pept2prot`, response });

describe("Pept2protCommunicator", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("posts the peptide with extra information and returns the response", async () => {
        const { requests } = mockFetch([pept2protRoute()]);

        const result = await new Pept2protCommunicator(API).getResponses("MDGTEYIIVK", true, false);

        expect(postBodies(requests)).toEqual([{ input: ["MDGTEYIIVK"], equate_il: true, tryptic: false, extra: true }]);
        expect(result).toEqual(pept2prot);
    });

    it("posts the tryptic setting", async () => {
        const { requests } = mockFetch([pept2protRoute()]);

        await new Pept2protCommunicator(API).getResponses("MDGTEYIIVK", false, true);

        expect(postBodies(requests)).toEqual([{ input: ["MDGTEYIIVK"], equate_il: false, tryptic: true, extra: true }]);
    });

    it("rejects when the request fails, and the next call still works", async () => {
        const communicator = new Pept2protCommunicator(API);
        mockFetch([{ ...pept2protRoute({ error: "x" }), status: 500 }]);

        await expect(communicator.getResponses("MDGTEYIIVK", true, false)).rejects.toThrow(/Request failed: 500/);

        mockFetch([pept2protRoute()]);
        await expect(communicator.getResponses("MDGTEYIIVK", true, false)).resolves.toEqual(pept2prot);
    });
});
