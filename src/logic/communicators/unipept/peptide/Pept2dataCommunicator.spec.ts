import { afterEach, describe, expect, it, vi } from "vitest";
import { once, patiently } from "@/logic/communicators/Patience";
import Pept2dataCommunicator from "./Pept2dataCommunicator";
import { mockFetch, postBodies } from "../../../../../tests/unit/fetchMock";

const API = "https://api.example.org";
const settings = { equate_il: true, tryptic: false, filter: { taxa: [816] } };

/** An API that finds every peptide. */
const mockApi = () => mockFetch([{
    method: "POST",
    url: `${API}/mpa/pept2data`,
    response: ({ peptides }: { peptides: string[] }) => ({ peptides: peptides.map(sequence => ({ sequence })) })
}]);

const process = async (peptides: string[], parallelRequests?: number, send = once) => {
    const sequences: string[] = [];
    await new Pept2dataCommunicator(API, send, 2, parallelRequests)
        .process(peptides, settings, response => sequences.push(response.sequence));
    return sequences;
};

describe("Pept2dataCommunicator", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("splits the peptides in batches and gives all responses", async () => {
        const { requests } = mockApi();

        expect((await process(["A", "B", "C", "D", "E"])).sort()).toEqual(["A", "B", "C", "D", "E"]);
        expect(postBodies(requests)).toEqual([
            { peptides: ["A", "B"], ...settings },
            { peptides: ["C", "D"], ...settings },
            { peptides: ["E"], ...settings }
        ]);
    });

    it.each([
        { given: undefined, allowed: 5 }, { given: 3, allowed: 3 }
    ])("sends no more than $allowed requests at once", async ({ given, allowed }) => {
        const { fetch } = mockApi();
        const answer = fetch.getMockImplementation()!;
        let atOnce = 0, most = 0;
        fetch.mockImplementation(async (...request) => {
            most = Math.max(most, ++atOnce);
            await new Promise(resolve => setTimeout(resolve));
            atOnce--;
            return answer(...request);
        });

        await process(Array.from({ length: 12 }, (_, i) => `${i}`), given);

        expect(fetch).toHaveBeenCalledTimes(6);
        expect(most).toBe(allowed);
    });

    it("tells after every batch how many peptides are looked up", async () => {
        mockApi();
        const done: number[] = [];

        await new Pept2dataCommunicator(API, once, 2)
            .process(["A", "B", "C", "D", "E"], settings, () => undefined, count => done.push(count));

        expect(done).toEqual([2, 4, 5]);
    });

    it("sends only the batch that failed again, when it is patient", async () => {
        const { fetch, requests } = mockApi();
        fetch.mockImplementationOnce(async () => new Response("", { status: 504 }));
        vi.useFakeTimers();

        const sequences = process(["A", "B", "C"], undefined, patiently);
        await vi.runAllTimersAsync();
        vi.useRealTimers();

        expect((await sequences).sort()).toEqual(["A", "B", "C"]);
        expect(postBodies(requests)).toMatchObject([{ peptides: ["C"] }, { peptides: ["A", "B"] }]);
    });

    it("rejects when a request fails", async () => {
        mockFetch([{ method: "POST", url: `${API}/mpa/pept2data`, response: "", status: 503 }]);

        await expect(process(["A"])).rejects.toThrow("Request failed: 503");
    });
});
