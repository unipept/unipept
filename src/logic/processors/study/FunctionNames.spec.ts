import { describe, expect, it } from "vitest";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import { functionCode, functionName, mainFunction } from "./FunctionNames";
import type { AnnotationKind, FunctionChange, ProteinChange } from "./ProteinChanges";

const names: Record<string, { name: string, namespace?: string }> = {
    "EC:1": { name: "an enzyme" }, "EC:2": { name: "another enzyme" }, "EC:9": { name: "Transferred entry: 7.3.2.1." },
    "IPR:1": { name: "A family", namespace: InterproNamespace.Family }, "IPR:2": { name: "A domain", namespace: InterproNamespace.Domain },
    "GO:1": { name: "a process", namespace: GoNamespace.BiologicalProcess },
    "GO:2": { name: "a function", namespace: GoNamespace.MolecularFunction },
    "GO:3": { name: "a place", namespace: GoNamespace.CellularComponent },
    "KEGG:1": { name: "A pathway" }
};

/** A change of 10 peptides. The annotations are given with their number of peptides, and a p-value. */
const change = (...functions: [annotation: string, peptides?: number, pValue?: number][]) => ({
    peptides: 10,
    functions: functions.map(([annotation, allPeptides = 10, pValue = 0.01]) =>
        ({ annotation, kind: annotation.split(":")[0] as AnnotationKind, allPeptides, pValue }) as FunctionChange)
}) as ProteinChange;
const mainOf = (...functions: Parameters<typeof change>) =>
    mainFunction(change(...functions), annotation => names[annotation]).annotation;

describe("mainFunction", () => {
    it("takes the kind that says best what a protein does", () => {
        const order = ["EC:1", "IPR:1", "GO:1", "IPR:2", "GO:2", "GO:3", "KEGG:1"];

        for (let i = 0; i < order.length; i++) {
            expect(mainOf(...order.slice(i).reverse().map((annotation): [string] => [annotation]))).toBe(order[i]);
        }
    });

    it("needs a name for at least half of the peptides, and else takes the first one", () => {
        expect(mainOf(["KEGG:1", 10], ["EC:1", 4], ["GO:1", 5])).toBe("GO:1");
        expect(mainOf(["KEGG:1", 4], ["EC:1", 4])).toBe("KEGG:1");
    });

    it("takes the one on the most peptides, and then the most certain one", () => {
        expect(mainOf(["EC:1", 6], ["EC:2", 7])).toBe("EC:2");
        expect(mainOf(["EC:1", 6, 0.02], ["EC:2", 6, 0.01])).toBe("EC:2");
    });

    it("takes an old enzyme number only when there is no other name", () => {
        expect(mainOf(["EC:9"], ["GO:3"])).toBe("GO:3");
        expect(mainOf(["EC:9"], ["GO:3", 2])).toBe("GO:3");
        expect(mainOf(["EC:9"])).toBe("EC:9");
    });
});

describe("functionName", () => {
    it.each([
        ["EC:3.6.3.27", "Transferred entry: 7.3.2.1.", "Old enzyme number, now 7.3.2.1"],
        ["EC:3.6.3.27", "Transferred entry: 7.3.2.1, 7.3.2.2, 7.3.2.3, 7.3.2.4 and 7.3.2.5.", "Old enzyme number, now split"],
        ["EC:3.6.3.27", "Deleted entry.", "Old enzyme number, withdrawn"],
        ["EC:2.3.1.54", "formate C-acetyltransferase", "formate C-acetyltransferase"],
        ["EC:2.3.1.54", undefined, "2.3.1.54"],
        ["GO:0006629", "", "GO:0006629"]
    ])("names %s with the name %s", (annotation, name, expected) => {
        expect(functionName(annotation, name)).toBe(expected);
    });
});

it("gives the kind and the code", () => {
    const codes = ([["EC", "EC:2.3.1.54"], ["GO", "GO:0006629"], ["IPR", "IPR:IPR000001"], ["KEGG", "KEGG:map1"]] as const)
        .map(([kind, annotation]) => functionCode({ kind, annotation }));

    expect(codes).toEqual(["Enzyme 2.3.1.54", "GO term GO:0006629", "InterPro IPR000001", "Pathway map1"]);
});
