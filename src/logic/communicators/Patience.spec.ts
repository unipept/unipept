import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "../../../tests/unit/fetchMock";
import NetworkUtils from "./NetworkUtils";
import { inTime, patiently, PAUSES, TIME_LIMIT } from "./Patience";

const URL = "https://example.org/data";
const ALL_PAUSES = PAUSES.reduce((sum, pause) => sum + pause, 0);

const lookUp = () => patiently(signal => NetworkUtils.getJSON(URL, signal));

describe("patiently", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    /** A server that fails in the given ways first, and then answers. */
    const failFirst = (...failures: (() => Promise<Response>)[]) => {
        const { fetch } = mockFetch([{ url: URL, response: "[1]" }]);
        failures.forEach(failure => fetch.mockImplementationOnce(failure));
        return fetch;
    };
    const status = (code: number) => async () => new Response("", { status: code });

    it("sends one request when there is an answer", async () => {
        const fetch = failFirst();

        await expect(lookUp()).resolves.toEqual([1]);
        expect(fetch).toHaveBeenCalledOnce();
        expect(vi.getTimerCount()).toBe(0);
    });

    it.each([
        ["a busy server", status(503)],
        ["a server with an error", status(500)],
        ["too many requests", status(429)],
        ["a lost connection", async () => { throw new TypeError("Failed to fetch"); }]
    ])("tries again after a pause for %s", async (_, failure) => {
        const fetch = failFirst(failure);
        const answer = lookUp();

        await vi.advanceTimersByTimeAsync(PAUSES[0] - 1);
        expect(fetch).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);

        await expect(answer).resolves.toEqual([1]);
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it("stops a request without an answer after a minute, and sends it again", async () => {
        const signals: AbortSignal[] = [];
        const fetch = failFirst();
        fetch.mockImplementationOnce((_, init) => new Promise((_resolve, reject) => {
            const signal = init!.signal!;
            signals.push(signal);
            signal.addEventListener("abort", () => reject(signal.reason));
        }));
        const answer = lookUp();

        await vi.advanceTimersByTimeAsync(TIME_LIMIT - 1);
        expect(signals[0].aborted).toBe(false);
        await vi.advanceTimersByTimeAsync(1 + PAUSES[0]);

        await expect(answer).resolves.toEqual([1]);
        expect(signals[0].aborted).toBe(true);
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it("fails with the last error after four tries", async () => {
        const { fetch } = mockFetch([{ url: URL, response: "", status: 504 }]);
        const answer = expect(lookUp()).rejects.toThrow("Request failed: 504");

        await vi.advanceTimersByTimeAsync(ALL_PAUSES);

        await answer;
        expect(fetch).toHaveBeenCalledTimes(4);
    });

    it("does not send a wrong request again", async () => {
        const { fetch } = mockFetch([{ url: URL, response: "", status: 400 }]);

        await expect(lookUp()).rejects.toThrow("Request failed: 400");
        expect(fetch).toHaveBeenCalledOnce();
    });

    it("does not wait for a request that ignores the signal", async () => {
        const answer = expect(inTime(() => new Promise(() => undefined))).rejects.toThrow("did not answer within 60 seconds");

        await vi.advanceTimersByTimeAsync(TIME_LIMIT);

        await answer;
    });
});
