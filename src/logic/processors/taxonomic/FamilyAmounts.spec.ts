import { describe, expect, it } from "vitest";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import { familyAmounts } from "./FamilyAmounts";

const taxon = (species: number, family: number) => ({
    id: species,
    lineage: Object.values(NcbiRank).map(rank => ({ species, family } as Record<string, number>)[rank] ?? 0)
});
const ranks = new TaxonRanks([taxon(817, 815), taxon(821, 815), taxon(166486, 186803), taxon(5, 0)]);

describe("familyAmounts", () => {
    it("adds up the species of a family, and its peptides without a species", () => {
        const species = new Map([
            [817, Float64Array.of(1, 2)], [821, Float64Array.of(10, 20)], [166486, Float64Array.of(3, 4)]
        ]);
        const peptides = [
            { species: [], family: 815, amounts: Float64Array.of(100, 200) },
            // These are in the amounts of the species already
            { species: [817, 821], family: 815, amounts: Float64Array.of(9, 9) }
        ];

        expect(familyAmounts(ranks, species, peptides)).toEqual(new Map([
            [815, Float64Array.of(111, 222)], [186803, Float64Array.of(3, 4)]
        ]));
    });

    it("leaves out species and peptides without a family", () => {
        const peptides = [{ species: [], family: 0, amounts: Float64Array.of(7) }];

        expect(familyAmounts(ranks, new Map([[5, Float64Array.of(1)]]), peptides).size).toBe(0);
    });
});
