/**
 * The cause of a failed analysis, as far as the error text tells it:
 * - connection: no response, because the browser is offline or the request did not reach the service;
 * - server: the service answered with a server error (5xx);
 * - busy: the service answered that it got too many requests (429);
 * - other: any other error.
 */
export type AnalysisFailure = "connection" | "server" | "busy" | "other";

/** The messages of fetch for a request without a response, in Chromium, Firefox and Safari. */
const NO_RESPONSE = /Failed to fetch|NetworkError when attempting to fetch resource|Load failed/;

/** The status code in the error of NetworkUtils for a response that is not OK. */
const STATUS = /Request failed: (\d{3})\b/;

/**
 * The cause of a failed analysis, from the text of its error.
 *
 * @param error The error of the analysis as text, such as "TypeError: Failed to fetch".
 * @param online Whether the browser has a network connection (navigator.onLine).
 */
export function analysisFailure(error: string, online: boolean): AnalysisFailure {
    const status = STATUS.exec(error);
    if (status) {
        const code = Number(status[1]);
        if (code === 429) {
            return "busy";
        }
        return code >= 500 ? "server" : "other";
    }

    return !online || NO_RESPONSE.test(error) ? "connection" : "other";
}

/** The title and the text of the callout for a failed analysis of a peptide. */
export function analysisFailureMessage(failure: AnalysisFailure, peptide: string): { title: string, text: string } {
    switch (failure) {
        case "connection":
            return {
                title: "No connection to the Unipept service",
                text: `The analysis of ${peptide} did not finish. Check your internet connection and try again.`
            };
        case "server":
            return {
                title: "The Unipept service has a problem",
                text: `The analysis of ${peptide} did not finish. This is a problem on our side. Try again in a few minutes.`
            };
        case "busy":
            return {
                title: "Too many requests",
                text: "The Unipept service is busy. Wait a moment and try again."
            };
        default:
            return {
                title: "The analysis failed",
                text: `Something went wrong while analysing ${peptide}. Try again.`
            };
    }
}
