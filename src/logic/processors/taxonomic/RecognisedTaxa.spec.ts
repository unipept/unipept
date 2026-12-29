import { describe, expect, it } from "vitest";
import RecognisedTaxa, { SpeciesRole } from "./RecognisedTaxa";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";

// phylum 1000 ─┬─ family 100 ─┬─ genus 10 ─── species 1, 2, 6 (strain 9 is of species 1)
//              │              └─ genus 11 ─── species 3
//              └─ family 101 ─── genus 12 ─── species 4 (and species 7 and 8, each in a genus of its own)
// phylum 1001 ─── family 102 ─── genus 13 ─── species 5
// Species 20 and 21 have no ranks above them.
const lineage = (phylum: number, family: number, genus: number, species: number) => {
    const ids: Partial<Record<NcbiRank, number>> =
        { [NcbiRank.Phylum]: phylum, [NcbiRank.Family]: family, [NcbiRank.Genus]: genus, [NcbiRank.Species]: species };
    return Object.values(NcbiRank).map(rank => ids[rank] || null) as number[];
};
const ranks = new TaxonRanks([
    { id: 1, lineage: lineage(1000, 100, 10, 1) },
    { id: 2, lineage: lineage(1000, 100, 10, 2) },
    { id: 3, lineage: lineage(1000, 100, 11, 3) },
    { id: 4, lineage: lineage(1000, 101, 12, 4) },
    { id: 5, lineage: lineage(1001, 102, 13, 5) },
    { id: 6, lineage: lineage(1000, 100, 10, 6) },
    { id: 7, lineage: lineage(1000, 101, 14, 7) },
    { id: 8, lineage: lineage(1000, 101, 15, 8) },
    { id: 9, lineage: lineage(1000, 100, 10, 1) },
    { id: 10, lineage: lineage(1000, 100, 10, 0) },
    { id: 20, lineage: lineage(0, 0, 0, 20) },
    { id: 21, lineage: lineage(0, 0, 0, 21) }
]);
const NOT_IN_ONTOLOGY = 30;

/** This many peptides that all match the same taxa. */
const peptides = (count: number, ...taxa: number[]): number[][] => Array(count).fill(taxa);

const recognised = (all: number[][], nearMisses: number[][] = []) => new RecognisedTaxa(ranks, all, nearMisses);

describe("RecognisedTaxa", () => {
    describe("species", () => {
        it("recognises a species from five peptides that point to it alone", () => {
            const taxa = recognised([...peptides(5, 1), ...peptides(4, 3), ...peptides(100, 1, 3)]);

            expect(taxa.roleOf(1)).toBe(SpeciesRole.Recognised);
            expect(taxa.roleOf(3)).toBe(SpeciesRole.None);
            expect([1, 3, 2, 5_000_000].map(species => taxa.ownPeptides(species))).toEqual([5, 4, 0, 0]);
        });

        it("counts the strains of a species as that species", () => {
            const taxa = recognised(peptides(5, 1, 9, 9));

            expect(taxa.roleOf(1)).toBe(SpeciesRole.Recognised);
        });

        it("does not count a peptide that also matches a taxon without a species", () => {
            expect(recognised(peptides(5, 1, 10)).roleOf(1)).toBe(SpeciesRole.None);
            expect(recognised(peptides(5, 10, 1)).roleOf(1)).toBe(SpeciesRole.None);
        });

        it("ignores taxa that are not in the ontology", () => {
            const taxa = recognised(peptides(5, NOT_IN_ONTOLOGY, 1, 5_000_000));

            expect(taxa.roleOf(1)).toBe(SpeciesRole.Recognised);
            expect(taxa.place([NOT_IN_ONTOLOGY, 1])).toEqual({ species: [1], family: 100 });
            expect(taxa.place([NOT_IN_ONTOLOGY])).toEqual({ species: [], family: 0 });
        });

        it("keeps a species of the same genus with at least 95% of the peptides as a relative", () => {
            const own = peptides(5, 1);

            expect(recognised([...own, ...peptides(95, 1, 2)]).roleOf(2)).toBe(SpeciesRole.Relative);
            expect(recognised([...own, ...peptides(94, 1, 2)]).roleOf(2)).toBe(SpeciesRole.None);
            // Another genus of the same family
            expect(recognised([...own, ...peptides(95, 1, 3)]).roleOf(3)).toBe(SpeciesRole.None);
        });

        it("compares a relative with the recognised species of its genus that has the most peptides", () => {
            // Species 1 has 105 peptides, species 2 has 5 and species 6 has 50
            const taxa = recognised([...peptides(5, 1), ...peptides(5, 2), ...peptides(50, 1, 6), ...peptides(50, 1, 3)]);

            expect(taxa.roleOf(2)).toBe(SpeciesRole.Recognised);
            expect(taxa.roleOf(6)).toBe(SpeciesRole.None);
        });

        it("has no relatives among the species without a genus", () => {
            const taxa = recognised([...peptides(5, 20), ...peptides(95, 20, 21)]);

            expect(taxa.roleOf(20)).toBe(SpeciesRole.Recognised);
            expect(taxa.roleOf(21)).toBe(SpeciesRole.None);
        });

        it("takes a species with half as many near misses as own peptides for a stand-in", () => {
            const own = peptides(10, 1);

            expect(recognised(own, peptides(5, 1, 9)).roleOf(1)).toBe(SpeciesRole.StandIn);
            expect(recognised(own, peptides(4, 1, 9)).roleOf(1)).toBe(SpeciesRole.Recognised);
        });

        it("does not keep the relatives of a stand-in", () => {
            const taxa = recognised([...peptides(5, 1), ...peptides(95, 1, 2)], peptides(5, 1));

            expect(taxa.roleOf(2)).toBe(SpeciesRole.None);
        });
    });

    describe("families", () => {
        it("recognises a family from five peptides that have no recognised species", () => {
            expect(recognised(peptides(5, 1, 3)).isRecognisedFamily(100)).toBe(true);
            expect(recognised(peptides(4, 1, 3)).isRecognisedFamily(100)).toBe(false);
            expect(recognised(peptides(100, 1)).isRecognisedFamily(100)).toBe(false);
        });

        it("tells which recognised families a peptide can come from", () => {
            const taxa = recognised([...peptides(5, 1, 3), ...peptides(5, 4, 7), ...peptides(4, 5)]);

            expect(taxa.recognisedFamilies([1, 3, 4, 5, NOT_IN_ONTOLOGY])).toEqual(new Set([100, 101]));
        });

        it("needs a tenth of the peptides of the largest family in the same phylum", () => {
            // The near misses make species 4 and 5 stand-ins, so their peptides have no recognised species
            const small = [...peptides(6, 4), ...peptides(6, 5)];
            const nearMisses = [...peptides(3, 4), ...peptides(3, 5)];

            const nextTo60 = recognised([...small, ...peptides(60, 1, 3)], nearMisses);
            expect(nextTo60.isRecognisedFamily(101)).toBe(true);

            const nextTo61 = recognised([...small, ...peptides(61, 1, 3)], nearMisses);
            expect(nextTo61.isRecognisedFamily(101)).toBe(false);
            // The family in another phylum is not compared with it
            expect(nextTo61.isRecognisedFamily(102)).toBe(true);
        });

        it("compares all peptides of the families, also those with a recognised species", () => {
            const large = peptides(100, 1);

            expect(recognised([...large, ...peptides(5, 7, 8), ...peptides(5, 4)]).isRecognisedFamily(101)).toBe(true);
            expect(recognised([...large, ...peptides(5, 7, 8)]).isRecognisedFamily(101)).toBe(false);
        });
    });

    describe("genera", () => {
        it("gives the genus that all taxa of a peptide are in, from five such peptides without a species", () => {
            const enough = recognised(peptides(5, 1, 2));
            expect([[1, 2], [1, 10], [1, 3], [3], [1, NOT_IN_ONTOLOGY], [NOT_IN_ONTOLOGY]].map(taxa => enough.genusOf(taxa)))
                .toEqual([10, 10, 0, 0, 10, 0]);
            expect(recognised(peptides(4, 1, 2)).genusOf([1, 2])).toBe(0);
        });

        it("needs a tenth of the peptides of the largest genus in the same family", () => {
            const small = peptides(5, 1, 2);

            expect(recognised([...small, ...peptides(50, 3)]).genusOf([1, 2])).toBe(10);
            expect(recognised([...small, ...peptides(51, 3)]).genusOf([1, 2])).toBe(0);
        });

        it("needs a recognised family", () => {
            // The family has less than a tenth of the peptides of the other one in its phylum
            const taxa = recognised([...peptides(5, 1, 2), ...peptides(51, 4)]);

            expect(taxa.isRecognisedFamily(100)).toBe(false);
            expect(taxa.genusOf([1, 2])).toBe(0);
        });
    });

    describe("place", () => {
        it("sorts the species by id", () => {
            const taxa = recognised([...peptides(5, 4), ...peptides(5, 20)]);

            expect(taxa.place([20, 4]).species).toEqual([4, 20]);
        });

        it("gives a shared peptide to the recognised species among its taxa", () => {
            const taxa = recognised([...peptides(5, 1), ...peptides(5, 4)]);

            expect(taxa.place([5, 3, 9])).toEqual({ species: [1], family: 100 });
            expect(taxa.place([4, 1])).toEqual({ species: [1, 4], family: 0 });
        });

        it("adds a relative only next to a recognised species", () => {
            const taxa = recognised([...peptides(5, 1), ...peptides(95, 1, 2)]);

            expect(taxa.place([2, 1])).toEqual({ species: [1, 2], family: 100 });
            expect(taxa.place([2])).toEqual({ species: [], family: 0 });

            const withOtherFamily = recognised([...peptides(5, 1), ...peptides(95, 1, 2), ...peptides(5, 4)]);
            expect(withOtherFamily.place([2, 4])).toEqual({ species: [2, 4], family: 0 });
        });

        it("trusts a stand-in for its family, not for its species", () => {
            const taxa = recognised([...peptides(5, 1), ...peptides(5, 4)], peptides(5, 4));

            expect(taxa.place([4])).toEqual({ species: [], family: 101 });
            expect(taxa.place([1, 4])).toEqual({ species: [1], family: 0 });
        });

        it("gives a peptide without a recognised species to its one recognised family", () => {
            const taxa = recognised([...peptides(5, 1, 3), ...peptides(5, 4)], peptides(5, 4));

            expect(taxa.place([1, 3])).toEqual({ species: [], family: 100 });
            // Taxon 10 is a genus, so it has no species
            expect(taxa.place([10])).toEqual({ species: [], family: 100 });
            expect(taxa.place([1, 4])).toEqual({ species: [], family: 0 });
            expect(taxa.place([])).toEqual({ species: [], family: 0 });
        });
    });

    describe("fitsAnimalsAndPlantsOnly", () => {
        // Species 1 to 3 are animals of family 100. Species 4 is a microbe of family 101, and 20 an animal without a family
        const animals = [1, 2, 3, 20];
        const withAnimals = new TaxonRanks([1, 2, 3, 4, 20].map(id => {
            const own = id === 20 ? lineage(0, 0, 0, 20) : lineage(1000, id === 4 ? 101 : 100, 10, id);
            own[Object.values(NcbiRank).indexOf(NcbiRank.Kingdom)] = animals.includes(id) ? 33208 : 2;
            return { id, lineage: own };
        }));
        const fits = (all: number[][], ...taxa: number[]) =>
            new RecognisedTaxa(withAnimals, all, []).fitsAnimalsAndPlantsOnly(taxa);

        it("looks at all taxa when none of their families is recognised", () => {
            expect(fits([], 1, 20)).toBe(true);
            expect(fits([], 1, 4)).toBe(false);
            expect(fits([], 20, NOT_IN_ONTOLOGY, 5_000_000)).toBe(true);
            expect(fits([], NOT_IN_ONTOLOGY)).toBe(false);
            expect(fits([])).toBe(false);
        });

        it("looks at the recognised families only when there are any", () => {
            const familyOfAnimals = peptides(5, 1, 3);

            expect(fits(familyOfAnimals, 1, 4)).toBe(true);
            expect(fits([...familyOfAnimals, ...peptides(4, 4)], 4)).toBe(false);
            expect(fits(peptides(5, 4, NOT_IN_ONTOLOGY).map(taxa => [...taxa]), 4)).toBe(false);
        });
    });
});
