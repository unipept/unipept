import { describe, expect, it } from "vitest";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { higherTaxa, rankAmounts } from "./RankAmounts";

const FIRMICUTES = 1239, CLOSTRIDIA = 186801, EUBACTERIALES = 186802, LACHNO = 186803, OSCILLO = 216572;
const BACTEROIDOTA = 976, BACTEROIDACEAE = 815, BACTEROIDES = 816, BACTERIA = 2;
const taxon = (id: number, ranks: Record<string, number>) => ({
    id, lineage: Object.values(NcbiRank).map(rank => ranks[rank] ?? 0)
});
const clostridia = { order: EUBACTERIALES, class: CLOSTRIDIA, phylum: FIRMICUTES, domain: BACTERIA };
const taxa = [
    taxon(817, { species: 817, genus: BACTEROIDES, family: BACTEROIDACEAE, phylum: BACTEROIDOTA, domain: BACTERIA }),
    taxon(820, { species: 820, genus: BACTEROIDES, family: BACTEROIDACEAE, phylum: BACTEROIDOTA, domain: BACTERIA }),
    taxon(166486, { species: 166486, genus: 841, family: LACHNO, ...clostridia }),
    taxon(OSCILLO, { family: OSCILLO, ...clostridia })
];
const { ofSpecies, ofPeptide } = higherTaxa(new TaxonRanks(taxa), taxa);
const peptide = (families: number[], genus = 0) => ofPeptide({ genus, families: new Set(families) });

describe("higherTaxa", () => {
    it("knows the taxa above a species, and which ranks it does not have", () => {
        expect(ofSpecies(166486))
            .toEqual({ genus: 841, order: EUBACTERIALES, class: CLOSTRIDIA, phylum: FIRMICUTES, domain: BACTERIA });
        expect(ofSpecies(817)).toEqual({ genus: BACTEROIDES, order: 0, class: 0, phylum: BACTEROIDOTA, domain: BACTERIA });
    });

    it("gives a peptide the taxa that all its families are in", () => {
        expect(peptide([LACHNO, OSCILLO]))
            .toEqual({ genus: 0, order: EUBACTERIALES, class: CLOSTRIDIA, phylum: FIRMICUTES, domain: BACTERIA });
        // The first family has no order, so its peptides can be from outside the order of the other one
        expect(peptide([BACTEROIDACEAE, LACHNO])).toEqual({ genus: 0, order: 0, class: 0, phylum: 0, domain: BACTERIA });
        expect(peptide([])).toEqual({ genus: 0, order: 0, class: 0, phylum: 0, domain: 0 });
    });

    it("gives a peptide the genus that all its taxa are in", () => {
        expect(peptide([BACTEROIDACEAE], BACTEROIDES)).toEqual(ofSpecies(817));
    });
});

describe("rankAmounts", () => {
    it("adds up the amounts per taxon of every rank, and leaves them as they are", () => {
        const parts = [
            { higherTaxa: ofSpecies(817), amounts: Float64Array.of(1, 2) },
            { higherTaxa: ofSpecies(820), amounts: Float64Array.of(10, 20) },
            { higherTaxa: ofSpecies(166486), amounts: Float64Array.of(5, 0) },
            { higherTaxa: peptide([LACHNO, OSCILLO]), amounts: Float64Array.of(3, 4) }
        ];

        expect(rankAmounts(parts)).toEqual({
            genus: new Map([[BACTEROIDES, Float64Array.of(11, 22)], [841, Float64Array.of(5, 0)]]),
            order: new Map([[EUBACTERIALES, Float64Array.of(8, 4)]]),
            class: new Map([[CLOSTRIDIA, Float64Array.of(8, 4)]]),
            phylum: new Map([[BACTEROIDOTA, Float64Array.of(11, 22)], [FIRMICUTES, Float64Array.of(8, 4)]]),
            domain: new Map([[BACTERIA, Float64Array.of(19, 26)]])
        });
        expect(parts[0].amounts).toEqual(Float64Array.of(1, 2));
    });
});
