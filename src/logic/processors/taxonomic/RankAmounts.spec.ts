import { describe, expect, it } from "vitest";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { rankAmounts } from "./RankAmounts";

const FIRMICUTES = 1239, CLOSTRIDIA = 186801, EUBACTERIALES = 186802, LACHNO = 186803, OSCILLO = 216572;
const BACTEROIDOTA = 976, BACTEROIDACEAE = 815, BACTEROIDES = 816, HOMINIDAE = 9604, HOMO = 9605, BACTERIA = 2;
const taxon = (id: number, ranks: Record<string, number>) => ({
    id, lineage: Object.values(NcbiRank).map(rank => ranks[rank] ?? 0)
});
const clostridia = { order: EUBACTERIALES, class: CLOSTRIDIA, phylum: FIRMICUTES, domain: BACTERIA };
const taxa = [
    taxon(817, { species: 817, genus: BACTEROIDES, family: BACTEROIDACEAE, phylum: BACTEROIDOTA, domain: BACTERIA }),
    taxon(820, { species: 820, genus: BACTEROIDES, family: BACTEROIDACEAE, phylum: BACTEROIDOTA, domain: BACTERIA }),
    taxon(166486, { species: 166486, genus: 841, family: LACHNO, ...clostridia }),
    taxon(OSCILLO, { family: OSCILLO, ...clostridia }),
    taxon(9606, { species: 9606, genus: 9605, family: HOMINIDAE, order: 9443, class: 40674, phylum: 7711, kingdom: 33208 })
];
const ranks = new TaxonRanks(taxa);
const none = new Map<number, Float64Array>();
const peptide = (families: number[], ...amounts: number[]) => ({ genus: 0, families: new Set(families), amounts: Float64Array.from(amounts) });

describe("rankAmounts", () => {
    it("adds up the species of every rank", () => {
        const species = new Map([
            [817, Float64Array.of(1, 2)], [820, Float64Array.of(10, 20)], [166486, Float64Array.of(5, 0)]
        ]);

        expect(rankAmounts(ranks, taxa, species, [])).toEqual({
            genus: new Map([[BACTEROIDES, Float64Array.of(11, 22)], [841, Float64Array.of(5, 0)]]),
            // The first two species have no order and no class
            order: new Map([[EUBACTERIALES, Float64Array.of(5, 0)]]),
            class: new Map([[CLOSTRIDIA, Float64Array.of(5, 0)]]),
            phylum: new Map([[BACTEROIDOTA, Float64Array.of(11, 22)], [FIRMICUTES, Float64Array.of(5, 0)]]),
            domain: new Map([[BACTERIA, Float64Array.of(16, 22)]])
        });
    });

    it("counts a peptide without a species where all its families are together", () => {
        const { genus, order, phylum, domain } = rankAmounts(ranks, taxa, none, [
            peptide([LACHNO, OSCILLO], 3, 4), peptide([OSCILLO], 10, 10), peptide([LACHNO], 0, 0), peptide([LACHNO, BACTEROIDACEAE], 100, 100), peptide([], 7, 7)
        ]);

        expect(genus.size).toBe(0);
        expect(order).toEqual(new Map([[EUBACTERIALES, Float64Array.of(13, 14)]]));
        expect(phylum).toEqual(new Map([[FIRMICUTES, Float64Array.of(13, 14)]]));
        // The two families of the shared peptide are of different phyla
        expect(domain).toEqual(new Map([[BACTERIA, Float64Array.of(113, 114)]]));
    });

    it("counts a peptide without a species in the genus of all its taxa, and in what is above it", () => {
        const species = new Map([[817, Float64Array.of(1)]]);
        const shared = { ...peptide([BACTEROIDACEAE], 10), genus: BACTEROIDES };

        const { genus, phylum } = rankAmounts(ranks, taxa, species, [shared]);

        expect(genus).toEqual(new Map([[BACTEROIDES, Float64Array.of(11)]]));
        expect(phylum).toEqual(new Map([[BACTEROIDOTA, Float64Array.of(11)]]));
    });

    it("can leave out animals and plants, and what they share with microbes", () => {
        const human = new Map([[9606, Float64Array.of(5)]]);
        const shared = [{ ...peptide([HOMINIDAE], 1), genus: HOMO }, peptide([HOMINIDAE, LACHNO], 1)];

        const ofMicrobes = rankAmounts(ranks, taxa, human, shared, id => !ranks.isAnimalOrPlant[id]);
        expect(Object.values(ofMicrobes).map(rows => rows.size)).toEqual([0, 0, 0, 0, 0]);
        const { genus, phylum } = rankAmounts(ranks, taxa, human, shared);
        expect([genus, phylum]).toEqual([new Map([[HOMO, Float64Array.of(6)]]), new Map([[7711, Float64Array.of(6)]])]);
    });

    it("leaves the amounts of the species as they are", () => {
        const species = new Map([[817, Float64Array.of(1)], [820, Float64Array.of(10)]]);

        rankAmounts(ranks, taxa, species, []);

        expect([...species.values()]).toEqual([Float64Array.of(1), Float64Array.of(10)]);
    });
});
