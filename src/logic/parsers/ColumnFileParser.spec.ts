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

    it("reads Windows line ends and skips empty lines", async () => {
        const result = await parse([`${header}\r`, "\r", "AALTER\t0.9\r", "\r", "MDGTEYIIVK\t0.8\r", ""]);

        expect(result.columns).toEqual(["sequence", "score"]);
        expect(result.rawPeptides).toBe("AALTER\nMDGTEYIIVK");
    });

    it("removes modifications and charge states if the sequences are sanitized", async () => {
        const lines = [header, "AAC[+57.02]LTER/2\t0.9"];

        expect((await parse(lines)).rawPeptides).toBe("AACLTER");
        expect((await parse(lines, { sanitizeSequenceColumn: false })).validPeptides).toBe(false);
    });

    it.each([
        ["first", ["AAL*TER\t0.9", "MDGTEYIIVK\t0.8"]],
        ["last", ["AALTER\t0.9", "MDGT*EYIIVK\t0.8"]],
    ])("reports an invalid sequence in the %s row", async (_, rows) => {
        const result = await parse([header, ...rows]);

        expect(result.validPeptides).toBe(false);
        expect(result.rawPeptides).toBe("");
    });

    it.each([
        ["first", ["AALTER\tunknown", "MDGTEYIIVK\t0.8"]],
        ["last", ["AALTER\t0.9", "MDGTEYIIVK\tunknown"]],
    ])("reports an invalid score in the %s row", async (_, rows) => {
        const result = await parse([header, ...rows]);

        expect(result.validIntensities).toBe(false);
        expect(result.intensities).toBeUndefined();
    });

    it("does not check the scores if no score column is selected", async () => {
        const result = await parse([header, "AALTER\tunknown"], { selectedIntensitiesColumn: "" });

        expect(result.validIntensities).toBe(true);
        expect(result.intensities).toBeUndefined();
    });

    it("reports a sequence column that is not in the table", async () => {
        const result = await parse([header, ...table], { selectedSequenceColumn: "Column 1" });

        expect(result.validPeptides).toBe(false);
        expect(result.rawPeptides).toBe("");
    });
});
