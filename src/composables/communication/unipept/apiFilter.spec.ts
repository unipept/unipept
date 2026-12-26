import { describe, expect, it } from "vitest";
import { apiFilter } from "./apiFilter";
import { FilterType } from "@/store/CustomFilterStore";

describe("apiFilter", () => {
    it.each([
        [FilterType.Taxon, [816], { taxa: [816] }],
        [FilterType.Proteome, ["UP000005640"], { proteomes: ["UP000005640"] }],
        [FilterType.Protein, ["P12345"], { proteins: ["P12345"] }],
        [FilterType.UniProtKB, undefined, undefined]
    ])("gives the filter %s in the form of the API", (filter, data, expected) => {
        expect(apiFilter({ filter, data, name: "My filter" })).toEqual(expected);
    });

    it("gives no filter without one", () => {
        expect(apiFilter(undefined)).toBeUndefined();
    });
});
