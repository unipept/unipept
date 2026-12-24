import { describe, expect, it } from "vitest";
import { parseColumnFile, type ColumnFileParserInput } from "./ColumnFileParser";

const header = "sequence\tscore";
const table = ["AALTER\t0.9", "MDGTEYIIVK\t0.8", "VVGLSTLPEIYEK\t0.7", "EGALDFFK\t0.6"];

const parse = (lines: string[], options: Partial<ColumnFileParserInput> = {}) => parseColumnFile({
    linesBuffer: new TextEncoder().encode(lines.join("\n")),
    useFirstRowAsHeader: true,
    sanitizeSequenceColumn: true,
    selectedSequenceColumn: "sequence",
    selectedIntensitiesColumn: "score",
    delimiter: "\t",
    ...options,
});

describe("parseColumnFile", () => {
    it("keeps every row below the header", async () => {
        const result = await parse([header, ...table]);

        expect(result.columns).toEqual(["sequence", "score"]);
        expect(result.rawPeptides).toBe("AALTER\nMDGTEYIIVK\nVVGLSTLPEIYEK\nEGALDFFK");
        expect(result.intensities).toEqual(new Map([["AALTER", 0.9], ["MDGTEYIIVK", 0.8], ["VVGLSTLPEIYEK", 0.7], ["EGALDFFK", 0.6]]));
    });

    it("keeps every row of a table without a header", async () => {
        const result = await parse(table, {
            useFirstRowAsHeader: false,
            selectedSequenceColumn: "Column 1",
            selectedIntensitiesColumn: "Column 2",
        });

        expect(result.columns).toEqual(["Column 1", "Column 2"]);
        expect(result.rawPeptides).toBe("AALTER\nMDGTEYIIVK\nVVGLSTLPEIYEK\nEGALDFFK");
        expect(result.intensities).toEqual(new Map([["AALTER", 0.9], ["MDGTEYIIVK", 0.8], ["VVGLSTLPEIYEK", 0.7], ["EGALDFFK", 0.6]]));
    });

    it("shows the first five rows in the preview", async () => {
        const result = await parse([header, ...table, "ELVISK\t0.5", "SAMPLER\t0.4"]);

        expect(result.rows.map(row => row[0])).toEqual(["AALTER", "MDGTEYIIVK", "VVGLSTLPEIYEK", "EGALDFFK", "ELVISK"]);
    });

    it("reports an invalid sequence in the first row", async () => {
        const result = await parse([header, "AAL*TER\t0.9", "MDGTEYIIVK\t0.8"]);

        expect(result.validPeptides).toBe(false);
        expect(result.rawPeptides).toBe("");
    });

    it("reports an invalid score in the first row", async () => {
        const result = await parse([header, "AALTER\tunknown", "MDGTEYIIVK\t0.8"]);

        expect(result.validIntensities).toBe(false);
        expect(result.intensities).toBeUndefined();
    });
});
