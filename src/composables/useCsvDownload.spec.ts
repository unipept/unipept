import { beforeEach, describe, expect, it, vi } from "vitest";

const saveBlobAs = vi.hoisted(() => vi.fn());

vi.mock("@/composables/useBlobDownload", () => ({ default: () => ({ saveBlobAs }) }));

import useCsvDownload, { createCsvString, TABLE_FORMATS, tableFileName } from "./useCsvDownload";
import { proteinTable } from "@/logic/utils/SinglePeptideReport";

describe("createCsvString", () => {
    it("quotes a cell with the separator or a quote, and doubles its quotes", () => {
        expect(createCsvString([["a", "b;c", "say \"hi\"", "1, 2"]])).toBe("a;\"b;c\";\"say \"\"hi\"\"\";1, 2");
    });

    it("quotes a cell with a line break", () => {
        expect(createCsvString([["a\nb", "c\rd", "e"]])).toBe("\"a\nb\";\"c\rd\";e");
    });
});

describe("TABLE_FORMATS", () => {
    it("offers comma, semicolon and tab separated tables, with the extension of each", () => {
        expect(TABLE_FORMATS.map(format => [format.title, format.subtitle, format.separator, format.extension])).toEqual([
            ["Comma separated", "CSV, international", ",", "csv"],
            ["Semicolon separated", "CSV, European", ";", "csv"],
            ["Tab separated", "TSV", "\t", "tsv"]
        ]);
    });

    it("names a file after its base name and the extension of the format", () => {
        expect(TABLE_FORMATS.map(format => tableFileName("unipept_AALTER_go_table", format))).toEqual([
            "unipept_AALTER_go_table.csv",
            "unipept_AALTER_go_table.csv",
            "unipept_AALTER_go_table.tsv"
        ]);
    });

    it("quotes the cells of the table of matched proteins that hold the separator of each format", () => {
        const rows = proteinTable([{
            id: "P1",
            name: "Alcohol dehydrogenase, zinc-type",
            organism: "Saccharomyces cerevisiae",
            taxonId: 4932,
            annotations: { go: [{ code: "GO:1" }, { code: "GO:2" }], ec: [{ code: "EC:1.1.1.1" }], ipr: [] }
        }]);
        const line = (separator: string) => createCsvString(rows, separator).split("\n")[1];

        expect(line(",")).toBe("P1,\"Alcohol dehydrogenase, zinc-type\",Saccharomyces cerevisiae,4932,GO:1; GO:2,EC:1.1.1.1,");
        expect(line(";")).toBe("P1;Alcohol dehydrogenase, zinc-type;Saccharomyces cerevisiae;4932;\"GO:1; GO:2\";EC:1.1.1.1;");
        expect(line("\t")).toBe("P1\tAlcohol dehydrogenase, zinc-type\tSaccharomyces cerevisiae\t4932\tGO:1; GO:2\tEC:1.1.1.1\t");
    });
});

describe("useCsvDownload", () => {
    const rows = [["name", "count"], ["a;b", "1"]];

    beforeEach(() => {
        saveBlobAs.mockReset();
    });

    it("saves the rows as CSV text with the separator under the file name", async () => {
        saveBlobAs.mockResolvedValue(true);

        await expect(useCsvDownload().download(rows, "table.tsv", "\t")).resolves.toBe(true);

        const [blob, name] = saveBlobAs.mock.calls[0];
        expect(name).toBe("table.tsv");
        expect(blob.type).toBe("text/csv;charset=utf-8");
        await expect(blob.text()).resolves.toBe("name\tcount\na;b\t1");
    });

    it("tells that a save was cancelled, and passes on a failure", async () => {
        saveBlobAs.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("The file cannot be written."));

        await expect(useCsvDownload().download(rows, "table.csv")).resolves.toBe(false);
        await expect(useCsvDownload().download(rows, "table.csv")).rejects.toThrow("cannot be written");
    });
});
