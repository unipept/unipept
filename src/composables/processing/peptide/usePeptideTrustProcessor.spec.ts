import { expect, it } from "vitest";
import { ShareableMap } from "shared-memory-datastructures";
import CountTable from "@/logic/processors/CountTable";
import type PeptideData from "@/logic/ontology/peptides/PeptideData";
import PeptideDataSerializer from "@/logic/ontology/peptides/PeptideDataSerializer";
import { peptideData } from "../../../../tests/unit/peptideData";
import usePeptideTrustProcessor from "./usePeptideTrustProcessor";

it("counts the matched, missed and cRAP peptides as often as they are searched, and lists each of them once", () => {
    const counts = new ShareableMap<string, number>();
    counts.set("AALTER", 4).set("MDGTEYIIVK", 3).set("LSSPATLNSR", 2).set("AAAAAK", 1);
    const data = new ShareableMap<string, PeptideData>({ serializer: new PeptideDataSerializer() });
    data.set("AALTER", peptideData());
    const { trust, process } = usePeptideTrustProcessor();

    process(new CountTable(counts), data, ["LSSPATLNSR"]);

    expect(trust.value).toEqual({
        searchedPeptides: 10,
        matchedPeptides: 4,
        missedCount: 4,
        missedPeptides: expect.arrayContaining(["MDGTEYIIVK", "AAAAAK"]),
        crapFilteredCount: 2,
        crapFilteredPeptides: ["LSSPATLNSR"]
    });
    expect(trust.value!.missedPeptides).toHaveLength(2);
});
