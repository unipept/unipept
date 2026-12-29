import { RequestError } from "@/logic/communicators/NetworkUtils";

/** How a request is sent, by a function that sends it once. */
export type Sending = <T>(request: (signal?: AbortSignal) => Promise<T>) => Promise<T>;

/** Sends a request once, and waits for as long as it takes. */
export const once: Sending = request => request();

/** An ordinary answer takes less than a few seconds. */
export const TIME_LIMIT = 60_000;
/** How long to wait before every new try. */
export const PAUSES = [2_000, 10_000, 30_000];

/**
 * Sends a request that only looks something up. When the server does not answer in time, is too busy or cannot be
 * reached, it is sent again, so that one lost request does not end a long analysis.
 *
 * @param request sends the request, and stops when the signal says so
 * @returns the answer. It fails with the last error when no try has an answer, or at once when trying again cannot help
 */
export async function patiently<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
    for (const pause of PAUSES) {
        try {
            return await inTime(request);
        } catch (error) {
            if (error instanceof RequestError && !error.isTemporary) {
                throw error;
            }
            await new Promise(resolve => setTimeout(resolve, pause));
        }
    }
    return inTime(request);
}

/** Sends a request once, and fails when there is no answer in time. Also when the request ignores the signal. */
export async function inTime<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    const tooLate = new Promise<never>((_, reject) =>
        controller.signal.addEventListener("abort", () => reject(controller.signal.reason)));
    const timer = setTimeout(
        () => controller.abort(new Error(`The server did not answer within ${TIME_LIMIT / 1000} seconds`)), TIME_LIMIT
    );
    try {
        return await Promise.race([request(controller.signal), tooLate]);
    } finally {
        clearTimeout(timer);
    }
}
