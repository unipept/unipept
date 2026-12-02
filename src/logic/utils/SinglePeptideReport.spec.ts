import { describe, expect, it } from "vitest";
import { analysisFailure, analysisFailureMessage, goChartFileName, goChartSubtitle, quickGoChartUrl, quickGoUrl, proteinCount, proteinTable, annotationCode, annotationReferences, byAnnotationCount, annotationCounts, annotationSummary, annotationUrl, interproCategoryName, matchesFilter, proteinSummary } from "@/logic/utils/SinglePeptideReport";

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
