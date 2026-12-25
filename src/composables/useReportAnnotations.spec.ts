import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePeptideAssay, fakeProtein } from "../../tests/unit/analysisFakes";
import { annotationOf, ontologyWith } from "../../tests/unit/reportFakes";
import type { TestPeptide } from "../../tests/unit/peptideData";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import { EcNamespace } from "@/logic/communicators/unipept/functional/EcResponse";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import useReportAnnotations, { filterRows } from "./useReportAnnotations";

vi.mock("lru-cache-idb", () => import("../../tests/unit/lruCacheIdbMock"));

const functions = [
    { code: "GO:0005524", name: "ATP binding", namespace: GoNamespace.MolecularFunction },
    { code: "GO:0006457", name: "protein folding", namespace: GoNamespace.BiologicalProcess },
    { code: "EC:5.6.1.7", name: "chaperonin ATPase", namespace: EcNamespace.Isomerases },
    { code: "IPR:IPR020818", name: "GroES chaperonin family", namespace: InterproNamespace.Family }
];

/** An analysis of ten matched proteins with different numbers for each kind of annotation. */
const DATA: TestPeptide = {
    proteinCounts: { all: 9, EC: 2, GO: 8, IPR: 5 },
    annotations: { "GO:0005524": 3, "GO:0006457": 8, "GO:0099999": 4, "EC:5.6.1.7": 2, "IPR:IPR020818": 5, "IPR:IPR099999": 1 }
};
const assay = (data = DATA) =>
    fakePeptideAssay({ proteins: Array.from({ length: 10 }, (_, i) => fakeProtein(`P${i}`, 2)), data });

describe("useReportAnnotations", () => {
    beforeEach(() => {
        ontologyWith({ functions });
    });

    it("gives the terms of each kind with their number of matched proteins, most proteins first", () => {
        const rows = (slug: Parameters<typeof annotationOf>[1]) => annotationOf(assay(), slug).rows.map(row => [row.code, row.name, row.count]);

        // A GO term without a definition has no namespace, so it has no place in the card
        expect(rows("go-terms")).toEqual([["GO:0006457", "protein folding", 8], ["GO:0005524", "ATP binding", 3]]);
        expect(rows("ec-numbers")).toEqual([["EC:5.6.1.7", "chaperonin ATPase", 2]]);
        expect(rows("interpro")).toEqual([["IPR:020818", "GroES chaperonin family", 5], ["IPR:099999", "Unknown", 1]]);
    });

    it("links each kind to its own site", () => {
        const { annotations } = useReportAnnotations(assay());

        expect(annotations.value.map(annotation => annotation.rows[0].url)).toEqual([
            expect.stringMatching(/amigo.*GO:0006457$/), expect.stringMatching(/uniprot.*EC:5\.6\.1\.7$/), expect.stringMatching(/interpro.*IPR020818/)
        ]);
    });

    it("says that it counts the first proteins when the API gave no more", () => {
        expect(useReportAnnotations(assay({ ...DATA, cutoffUsed: true })).functionLine.value).toBe("9 of the first 10 matched proteins have an annotation");
    });

    it("names the numbers of each kind and of all annotations", () => {
        const { annotations, functionLine } = useReportAnnotations(assay());

        expect(annotations.value.map(annotation => annotation.counts))
            .toEqual(["8 proteins · 2 terms", "2 proteins · 1 number", "5 proteins · 2 entries"]);
        expect(functionLine.value).toBe("9 of the 10 matched proteins have an annotation");
    });

    it("says why a card is empty: no protein has a term, or no term is on enough of them", () => {
        const { annotations } = useReportAnnotations(assay({ proteinCounts: { all: 4, EC: 0, GO: 4, IPR: 0 } }));

        expect(annotations.value.map(annotation => annotation.empty)).toEqual([
            "4 of the 10 matched proteins have a GO term, but no term is on more than 5% of them.",
            "No matched protein has an EC number.",
            "No matched protein has an InterPro entry."
        ]);
    });

    it("has no rows before the analysis is done, when the ontology misses definitions", () => {
        const running = assay();
        running.status = AnalysisStatus.Running;

        expect(useReportAnnotations(running).annotations.value.map(annotation => annotation.rows)).toEqual([[], [], []]);
    });
});

describe("filterRows", () => {
    it.each([
        ["the code on the page", "IPR:0208", 1],
        ["the code in the data", "ipr:ipr0208", 1],
        ["the name", "groes", 1],
        ["the detail", "family", 1],
        ["nothing", "kinase", 0],
        ["an empty filter", "", 2]
    ])("finds rows by %s", (_, filter, count) => {
        ontologyWith({ functions });

        expect(filterRows(annotationOf(assay(), "interpro").rows, filter)).toHaveLength(count);
    });
});
