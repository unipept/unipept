import { describe, expect, it } from "vitest";
import { analysisFailure, analysisFailureMessage, goChartFileName, lineageTable, goChartSubtitle, quickGoChartUrl, quickGoUrl, proteinCount, proteinTable, annotationCode, annotationReferences, byAnnotationCount, annotationCounts, annotationSummary, annotationUrl, interproCategoryName, matchesFilter, proteinSummary, taxonomySummary } from "@/logic/utils/SinglePeptideReport";

const blautia = { id: 572511, name: "Blautia", rank: "genus" };

describe("taxonomySummary", () => {
    it("names the lowest common ancestor with its rank", () => {
        expect(taxonomySummary(4, 3, blautia)).toBe("4 proteins in 3 organisms, all in the genus Blautia");
    });

    it("uses the singular for one protein and one organism", () => {
        expect(taxonomySummary(1, 1, { id: 2, name: "Bacteria", rank: "domain" }))
            .toBe("1 protein in 1 organism, all in the domain Bacteria");
    });

    it("leaves out the lowest common ancestor when it is the root or unknown", () => {
        expect(taxonomySummary(9153, 6542, { id: 1, name: "root", rank: "no rank" })).toBe("9 153 proteins in 6 542 organisms");
        expect(taxonomySummary(2, 2, undefined)).toBe("2 proteins in 2 organisms");
    });

    it("leaves out a rank that does not name a level", () => {
        expect(taxonomySummary(5, 2, { id: 1783272, name: "Terrabacteria group", rank: "clade" }))
            .toBe("5 proteins in 2 organisms, all in Terrabacteria group");
    });

    it("marks a lower limit", () => {
        expect(taxonomySummary(10000, 20, blautia, true)).toBe("More than 10 000 proteins in 20 organisms, all in the genus Blautia");
    });
});

describe("annotationSummary", () => {
    it("gives the share of annotated proteins", () => {
        expect(annotationSummary(3, 4)).toBe("3 of the 4 matched proteins have an annotation");
        expect(annotationSummary(1, 4, "a GO term")).toBe("1 of the 4 matched proteins has a GO term");
    });

    it("words no and all annotated proteins", () => {
        expect(annotationSummary(0, 4, "an EC number")).toBe("No matched protein has an EC number");
        expect(annotationSummary(4, 4)).toBe("All 4 matched proteins have an annotation");
    });

    it("words a single matched protein", () => {
        expect(annotationSummary(1, 1, "an InterPro entry")).toBe("The matched protein has an InterPro entry");
        expect(annotationSummary(0, 1)).toBe("No matched protein has an annotation");
    });

    it("refers to the first proteins when the API limits the matches", () => {
        expect(annotationSummary(9153, 10000, "an annotation", true))
            .toBe("9\u2009153 of the first 10\u2009000 matched proteins have an annotation");
    });
});

describe("proteinSummary", () => {
    it("counts the UniProt entries", () => {
        expect(proteinSummary(4)).toBe("4 UniProt entries");
        expect(proteinSummary(1)).toBe("1 UniProt entry");
        expect(proteinSummary(10000, true)).toBe("More than 10 000 UniProt entries");
    });
});

describe("matchesFilter", () => {
    it("finds the filter in any text, ignoring case", () => {
        expect(matchesFilter(["GO:0005524", "ATP binding"], "atp")).toBe(true);
        expect(matchesFilter(["GO:0005524", "ATP binding"], "0005524")).toBe(true);
        expect(matchesFilter(["GO:0005524", "ATP binding"], "kinase")).toBe(false);
    });

    it("matches everything with an empty filter", () => {
        expect(matchesFilter(["GO:0005524"], "")).toBe(true);
        expect(matchesFilter([], "  ")).toBe(true);
    });
});

describe("annotationCounts", () => {
    it("counts the proteins and the terms", () => {
        expect(annotationCounts(7697, 12, ["term", "terms"])).toBe("7\u2009697 proteins · 12 terms");
    });

    it("uses the singular for one protein and one term", () => {
        expect(annotationCounts(1, 1, ["number", "numbers"])).toBe("1 protein · 1 number");
        expect(annotationCounts(0, 0, ["entry", "entries"])).toBe("0 proteins · 0 entries");
    });
});

describe("annotationUrl", () => {
    it("links each kind of annotation to its external site", () => {
        expect(annotationUrl("go", "GO:0005524")).toBe("http://amigo.geneontology.org/amigo/search/ontology?q=GO:0005524");
        expect(annotationUrl("ec", "EC:3.1.3.3")).toBe("https://www.uniprot.org/uniprot/?query=EC:3.1.3.3");
        expect(annotationUrl("ipr", "IPR:IPR020818")).toBe("https://www.ebi.ac.uk/interpro/search/text/IPR020818/#table");
    });
});

describe("annotationCode", () => {
    it("leaves out the second IPR of an InterPro code", () => {
        expect(annotationCode("IPR:IPR020818")).toBe("IPR:020818");
        expect(annotationCode("GO:0005524")).toBe("GO:0005524");
    });
});

describe("interproCategoryName", () => {
    it("names a category in lower case or with a capital, and PTM in capitals", () => {
        expect(interproCategoryName("Homologous superfamily")).toBe("homologous superfamily");
        expect(interproCategoryName("domain", true)).toBe("Domain");
        expect(interproCategoryName("ptm")).toBe("PTM");
    });
});

describe("byAnnotationCount", () => {
    const protein = (id: string, go: number, ec: number, ipr: number) => ({
        id,
        annotations: { go: Array(go).fill("go"), ec: Array(ec).fill("ec"), ipr: Array(ipr).fill("ipr") }
    });

    it("puts the proteins with the most annotations first and keeps the order of a tie", () => {
        const proteins = [protein("a", 0, 0, 0), protein("b", 1, 0, 1), protein("c", 2, 1, 0), protein("d", 0, 0, 2)];
        expect(byAnnotationCount(proteins).map(p => p.id)).toEqual(["c", "b", "d", "a"]);
        expect(proteins.map(p => p.id)).toEqual(["a", "b", "c", "d"]);
    });
});

describe("annotationReferences", () => {
    it("adds the prefix of the kind to a reference without it", () => {
        expect(annotationReferences("EC", ["EC:4.2.1.46", "1.1.1.1"])).toEqual(["EC:4.2.1.46", "EC:1.1.1.1"]);
        expect(annotationReferences("GO", ["GO:0005524"])).toEqual(["GO:0005524"]);
        expect(annotationReferences("IPR", ["IPR005888"])).toEqual(["IPR:IPR005888"]);
    });

    it("leaves out empty and repeated references", () => {
        expect(annotationReferences("EC", [""])).toEqual([]);
        expect(annotationReferences("IPR", ["IPR005888", " ", "IPR005888"])).toEqual(["IPR:IPR005888"]);
    });
});

describe("proteinCount", () => {
    it("counts the proteins", () => {
        expect(proteinCount(620)).toBe("620 proteins");
        expect(proteinCount(1)).toBe("1 protein");
        expect(proteinCount(7697)).toBe("7\u2009697 proteins");
    });
});

describe("proteinTable", () => {
    const protein = (id: string, name: string, go: string[], ec: string[], ipr: string[]) => ({
        id,
        name,
        organism: "Saccharomyces cerevisiae",
        taxonId: 4932,
        annotations: {
            go: go.map(code => ({ code })),
            ec: ec.map(code => ({ code })),
            ipr: ipr.map(code => ({ code }))
        }
    });

    it("has a header row and a row per protein, in the order of the proteins", () => {
        const rows = proteinTable([
            protein("P00330", "Alcohol dehydrogenase 1", ["GO:0005737", "GO:0004022"], ["EC:1.1.1.1"], ["IPR:IPR002328"]),
            protein("S5RZC2", "alcohol dehydrogenase", [], [], [])
        ]);

        expect(rows).toEqual([
            ["uniprot accession", "protein name", "organism", "ncbi taxon id", "go terms", "ec numbers", "interpro entries"],
            ["P00330", "Alcohol dehydrogenase 1", "Saccharomyces cerevisiae", "4932", "GO:0005737; GO:0004022", "EC:1.1.1.1", "IPR:002328"],
            ["S5RZC2", "alcohol dehydrogenase", "Saccharomyces cerevisiae", "4932", "", "", ""]
        ]);
    });
});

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

describe("QuickGO", () => {
    it("links to the annotations of the terms", () => {
        expect(quickGoUrl(["GO:0006096", "GO:0006094"]))
            .toBe("https://www.ebi.ac.uk/QuickGO/annotations?goId=GO:0006096,GO:0006094");
    });

    it("asks the chart of the sorted terms, with or without the key", () => {
        expect(quickGoChartUrl(["GO:0006096", "GO:0006094"], true))
            .toBe("https://www.ebi.ac.uk/QuickGO/services/ontology/go/terms/GO:0006094,GO:0006096/chart?showKey=true");
        expect(quickGoChartUrl(["GO:0006096"], false)).toMatch(/\/GO:0006096\/chart\?showKey=false$/);
    });

    it("names the file of the chart after the peptide and the namespace", () => {
        expect(goChartFileName("AALTER", "Biological process")).toBe("unipept_AALTER_go_biological_process_chart.png");
    });

    it("says how many terms the chart shows", () => {
        expect(goChartSubtitle("Biological process", 3)).toBe("Biological process · the 3 most frequent terms and their ancestors");
        expect(goChartSubtitle("Molecular function", 1)).toBe("Molecular function · the most frequent term and its ancestors");
    });
});

describe("lineageTable", () => {
    const ranks = ["domain", "kingdom", "phylum", "genus", "species"];
    const taxa: Record<number, { name: string, rank: string, lineage: (number | null)[] }> = {
        2: { name: "Bacteria", rank: "domain", lineage: [2, null, null, null, null] },
        1239: { name: "Bacillota", rank: "phylum", lineage: [2, null, 1239, null, null] },
        1350: { name: "Enterococcus", rank: "genus", lineage: [2, null, 1239, 1350, null] },
        1351: { name: "Enterococcus faecalis", rank: "species", lineage: [2, null, 1239, 1350, 1351] },
        562: { name: "Escherichia coli", rank: "species", lineage: [2, null, null, -1, 562] },
        9606: { name: "Homo sapiens", rank: "species", lineage: [2759, 33208, null, 9605, 9606] },
        2759: { name: "Eukaryota", rank: "domain", lineage: [2759] },
        33208: { name: "Metazoa", rank: "kingdom", lineage: [2759, 33208] },
        9605: { name: "Homo", rank: "genus", lineage: [2759, 33208, 9605] }
    };
    const definition = (id: number) => taxa[id];

    it("gives one row per organism with its proteins and the name of its ancestor at each rank", () => {
        const table = lineageTable([1351, 562, 1351, 9606, 562, 1351], definition, ranks);

        expect(table[0]).toEqual(["organism", "ncbi taxon id", "proteins", "domain", "kingdom", "phylum", "genus", "species"]);
        expect(table.slice(1)).toEqual([
            ["Enterococcus faecalis", "1351", "3", "Bacteria", "", "Bacillota", "Enterococcus", "Enterococcus faecalis"],
            ["Escherichia coli", "562", "2", "Bacteria", "", "", "", "Escherichia coli"],
            ["Homo sapiens", "9606", "1", "Eukaryota", "Metazoa", "", "Homo", "Homo sapiens"]
        ]);
    });

    it("orders organisms with the same number of proteins by name, and keeps an unknown organism", () => {
        const table = lineageTable([9606, 1350, 7], definition, ranks);

        expect(table.slice(1).map(row => row.slice(0, 3))).toEqual([
            ["", "7", "1"],
            ["Enterococcus", "1350", "1"],
            ["Homo sapiens", "9606", "1"]
        ]);
        expect(table[1].slice(3)).toEqual(["", "", "", "", ""]);
    });

    it("puts a taxon in the column of its own rank", () => {
        const odd: typeof taxa = { ...taxa, 99: { name: "Odd", rank: "species", lineage: [2, 1239, null, null, null] } };
        const table = lineageTable([99], (id: number) => odd[id], ranks);

        expect(table[1]).toEqual(["Odd", "99", "1", "Bacteria", "", "Bacillota", "", ""]);
    });
});
