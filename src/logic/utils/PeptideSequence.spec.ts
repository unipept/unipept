import { describe, expect, it } from "vitest";
import { isValidPeptide, peptideRules, singlePeptideRoute } from "@/logic/utils/PeptideSequence";

describe("isValidPeptide", () => {
    it("accepts sequences of 5 to 50 letters", () => {
        expect(isValidPeptide("AALTR")).toBe(true);
        expect(isValidPeptide("mdgteyiivk")).toBe(true);
        expect(isValidPeptide("A".repeat(50))).toBe(true);
    });

    it("rejects sequences that are too short or too long", () => {
        expect(isValidPeptide("AALT")).toBe(false);
        expect(isValidPeptide("A".repeat(51))).toBe(false);
    });

    it("rejects sequences with other characters", () => {
        expect(isValidPeptide("")).toBe(false);
        expect(isValidPeptide("AALT1R")).toBe(false);
        expect(isValidPeptide("AAL TER")).toBe(false);
    });
});

describe("peptideRules", () => {
    const errors = (value: string) => peptideRules.map(rule => rule(value)).filter(result => result !== true);

    it("has no errors for a valid peptide", () => {
        expect(errors("MDGTEYIIVK")).toEqual([]);
    });

    it("reports the characters and the length", () => {
        expect(errors("AB1")).toEqual([
            "Peptide can only consist of letters",
            "Peptide should consist of 5 to 50 characters"
        ]);
    });
});

describe("singlePeptideRoute", () => {
    it("upper-cases the sequence and leaves the tryptic setting out when it is off", () => {
        expect(singlePeptideRoute("mdgteyiivk", true, false)).toEqual({
            name: "spaResult", params: { sequence: "MDGTEYIIVK" }, query: { equate: "true" }
        });
    });

    it("adds the tryptic setting when it is on", () => {
        expect(singlePeptideRoute("AALTER", false, true).query).toEqual({ equate: "false", tryptic: "true" });
    });
});
