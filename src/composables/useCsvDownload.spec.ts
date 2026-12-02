import { describe, expect, it } from "vitest";
import { createCsvString, TABLE_FORMATS, tableFileName } from "./useCsvDownload";
import { proteinTable } from "@/logic/utils/SinglePeptideReport";

describe("createCsvString", () => {
    it("quotes a cell with the separator or a quote, and doubles its quotes", () => {
        expect(createCsvString([["a", "b;c", "say \"hi\"", "1, 2"]])).toBe("a;\"b;c\";\"say \"\"hi\"\"\";1, 2");
    });

    it("writes the table of matched proteins with the lists of annotations quoted", () => {
        const rows = proteinTable([{
            id: "Q1",
            name: "Protein \"A\", subunit",
            organism: "Saccharomyces cerevisiae",
            taxonId: 4932,
            annotations: { go: [{ code: "GO:1" }, { code: "GO:2" }], ec: [], ipr: [] }
        }]);

        expect(createCsvString(rows).split("\n")).toEqual([
            "uniprot accession;protein name;organism;ncbi taxon id;go terms;ec numbers;interpro entries",
            "Q1;\"Protein \"\"A\"\", subunit\";Saccharomyces cerevisiae;4932;\"GO:1; GO:2\";;"
        ]);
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
