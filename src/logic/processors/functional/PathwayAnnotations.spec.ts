import { describe, expect, it } from "vitest";
import { enzymes, pathways } from "../../../../tests/unit/fakePathwayPilot";
import { enzymePathways, mainEnzyme, withPathways } from "./PathwayAnnotations";

const peptide = (family: number, ...annotations: string[]) => ({ family, annotations });

describe("enzymePathways", () => {
    it("leaves out the overviews and the human diseases", () => {
        expect(enzymePathways(enzymes, pathways)).toEqual(new Map([
            ["9.9.9.1", ["map1"]], ["9.9.9.2", ["map1"]], ["9.9.9.3", ["map1"]],
            ["8.8.8.1", ["map2"]], ["8.8.8.2", ["map2"]], ["8.8.8.3", ["map2"]],
            ["7.7.7.1", ["map3", "map4"]], ["7.7.7.2", ["map3", "map4"]], ["7.7.7.3", ["map3", "map4"]],
            ["4.4.4.1", ["map5"]], ["4.4.4.2", ["map5"]], ["4.4.4.3", ["map5"]]
        ]));
    });
});

describe("withPathways", () => {
    const all = enzymePathways(enzymes, pathways);

    it("gives a peptide the pathways of its enzymes, each once", () => {
        const peptides = [
            peptide(815, "EC:9.9.9.1", "EC:9.9.9.2", "GO:0000001"), peptide(815, "EC:9.9.9.3"), peptide(815, "IPR:IPR000001")
        ];

        expect(withPathways(peptides, all).map(({ annotations }) => annotations)).toEqual([
            ["EC:9.9.9.1", "EC:9.9.9.2", "GO:0000001", "KEGG:map1"], ["EC:9.9.9.3", "KEGG:map1"], ["IPR:IPR000001"]
        ]);
    });

    it("needs three enzymes of a pathway in the family itself", () => {
        const peptides = [
            peptide(815, "EC:9.9.9.1"), peptide(815, "EC:9.9.9.1"), peptide(815, "EC:9.9.9.2"), peptide(186803, "EC:9.9.9.3")
        ];

        expect(withPathways(peptides, all)).toEqual(peptides);
        // In another group it can have three
        expect(withPathways(peptides, all, () => 0).every(({ annotations }) => annotations.includes("KEGG:map1"))).toBe(true);
    });
});

describe("mainEnzyme", () => {
    const all = enzymePathways(enzymes, pathways);
    const [first, second] = [peptide(815, "EC:9.9.9.1"), peptide(815, "EC:9.9.9.2")];
    // An enzyme that is not in the pathway does not count
    const other = peptide(815, "EC:9.9.9.1", "EC:1.1.1.1");

    it("is the enzyme of at least three quarters of the peptides", () => {
        expect(mainEnzyme([other, first, first, second], "KEGG:map1", all)).toBe("EC:9.9.9.1");
        expect(mainEnzyme([other, first, second, second], "KEGG:map1", all)).toBeUndefined();
    });
});
