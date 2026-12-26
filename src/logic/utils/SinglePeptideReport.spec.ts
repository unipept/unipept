import { describe, expect, it } from "vitest";
import { analysisFailure, analysisFailureMessage } from "@/logic/utils/SinglePeptideReport";

describe("analysisFailure", () => {
    it("finds no response in the fetch error of each browser", () => {
        expect(analysisFailure("TypeError: Failed to fetch", true)).toBe("connection");
        expect(analysisFailure("Uncaught TypeError: Failed to fetch", true)).toBe("connection");
        expect(analysisFailure("TypeError: NetworkError when attempting to fetch resource.", true)).toBe("connection");
        expect(analysisFailure("TypeError: Load failed", true)).toBe("connection");
    });

    it("finds no response when the browser is offline", () => {
        expect(analysisFailure("Error: something else", false)).toBe("connection");
    });

    it("finds a server error from the status code", () => {
        expect(analysisFailure("Error: Request failed: 500 Internal Server Error (https://api.unipept.ugent.be/api/v2/pept2prot)", true))
            .toBe("server");
        expect(analysisFailure("Uncaught Error: Request failed: 502 Bad Gateway (https://api.unipept.ugent.be/mpa/pept2data)", false))
            .toBe("server");
    });

    it("finds too many requests from the status code", () => {
        expect(analysisFailure("Error: Request failed: 429 Too Many Requests (https://api.unipept.ugent.be/api/v2/pept2prot)", true))
            .toBe("busy");
    });

    it("gives other for another status code or another error", () => {
        expect(analysisFailure("Error: Request failed: 404 Not Found (https://api.unipept.ugent.be/mpa/pept2data)", true)).toBe("other");
        expect(analysisFailure("TypeError: Cannot read properties of undefined (reading 'lca')", true)).toBe("other");
        expect(analysisFailure("Unknown error", true)).toBe("other");
    });
});

describe("analysisFailureMessage", () => {
    it("names the cause in the title and the peptide in the text", () => {
        expect(analysisFailureMessage("connection", "AALTER")).toEqual({
            title: "No connection to the Unipept service",
            text: "The analysis of AALTER did not finish. Check your internet connection and try again."
        });
        expect(analysisFailureMessage("server", "AALTER").title).toBe("The Unipept service has a problem");
        expect(analysisFailureMessage("busy", "AALTER")).toEqual({
            title: "Too many requests",
            text: "The Unipept service is busy. Wait a moment and try again."
        });
        expect(analysisFailureMessage("other", "AALTER").text)
            .toBe("Something went wrong while analysing AALTER. Try again.");
    });
});
