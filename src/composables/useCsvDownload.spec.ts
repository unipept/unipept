import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

const access = vi.hoisted(() => ({ isSupported: true, saveAs: vi.fn(), data: undefined as unknown }));

vi.mock("@vueuse/core", async importOriginal => ({
    ...await importOriginal<typeof import("@vueuse/core")>(),
    useFileSystemAccess: () => {
        const data = ref<unknown>();
        return {
            isSupported: ref(access.isSupported),
            data,
            saveAs: (options: unknown) => {
                access.data = data.value;
                return access.saveAs(options);
            }
        };
    }
}));

import useCsvDownload, { createCsvString, TABLE_FORMATS, tableFileName } from "./useCsvDownload";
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

describe("useCsvDownload", () => {
    const rows = [["name", "count"], ["a;b", "1"]];

    beforeEach(() => {
        access.isSupported = true;
        access.saveAs.mockReset();
        access.data = undefined;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it("saves the rows as CSV text with the separator under the suggested name", async () => {
        access.saveAs.mockResolvedValue(undefined);

        await useCsvDownload().download(rows, "table.tsv", "\t");

        expect(access.saveAs).toHaveBeenCalledWith({ suggestedName: "table.tsv" });
        expect(access.data).toBe("name\tcount\na;b\t1");
    });

    it("takes a cancelled save dialog as nothing saved", async () => {
        access.saveAs.mockRejectedValue(new DOMException("The user aborted a request.", "AbortError"));
        vi.spyOn(console, "error").mockImplementation(() => {});

        await expect(useCsvDownload().download(rows, "table.csv", ";")).resolves.toBeUndefined();
    });

    it("downloads the CSV text through a link without the file system access API", async () => {
        access.isSupported = false;
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const link = { href: "", download: "", click: vi.fn() };
        vi.stubGlobal("document", {
            createElement: () => link,
            body: { appendChild: vi.fn(), removeChild: vi.fn() }
        });
        const blobs: Blob[] = [];
        vi.stubGlobal("URL", { createObjectURL: (blob: Blob) => (blobs.push(blob), "blob:table") });

        await useCsvDownload().download(rows, "table.csv", ";");

        expect(link).toMatchObject({ href: "blob:table", download: "table.csv" });
        expect(link.click).toHaveBeenCalledOnce();
        expect(blobs[0].type).toBe("text/csv");
        await expect(blobs[0].text()).resolves.toBe("name;count\n\"a;b\";1");
    });
});
