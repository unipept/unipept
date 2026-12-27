import { describe, expect, it } from "vitest";
import TaxonRanks, { UNKNOWN } from "./TaxonRanks";
import { NcbiRank } from "./Ncbi";

/** A lineage as the API gives it: one place per rank, with null for a rank without a taxon. */
const lineage = (ids: Partial<Record<NcbiRank, number>>) =>
    Object.values(NcbiRank).map(rank => ids[rank] ?? null) as number[];

const bacteroidesFragilis = {
    [NcbiRank.Domain]: 2, [NcbiRank.Phylum]: 976, [NcbiRank.Order]: 171549, [NcbiRank.Family]: 815,
    [NcbiRank.Genus]: 816, [NcbiRank.Species]: 817
};

describe("TaxonRanks", () => {
    it("finds the ranks of a species and of a strain below it", () => {
        const ranks = new TaxonRanks([
            { id: 817, lineage: lineage(bacteroidesFragilis) },
            { id: 272559, lineage: lineage({ ...bacteroidesFragilis, [NcbiRank.Strain]: 272559 }) }
        ]);

        for (const taxon of [817, 272559]) {
            expect(ranks.species[taxon]).toBe(817);
            expect(ranks.family[taxon]).toBe(815);
        }
        expect(ranks.genus[817]).toBe(816);
        expect(ranks.phylum[815]).toBe(976);
    });

    it("finds the ranks of a strain that is not in its own lineage, and the family of its species", () => {
        const ranks = new TaxonRanks([{ id: 272559, lineage: lineage(bacteroidesFragilis) }]);

        expect(ranks.species[272559]).toBe(817);
        expect(ranks.family[817]).toBe(815);
        expect(ranks.species[817]).toBe(UNKNOWN);
    });

    it("gives 0 for a rank that a taxon does not have", () => {
        const ranks = new TaxonRanks([{ id: 816, lineage: lineage({ ...bacteroidesFragilis, [NcbiRank.Species]: undefined }) }]);

        expect(ranks.species[816]).toBe(0);
        expect(ranks.family[816]).toBe(815);
    });

    it("tells a taxon that is not in the ontology from one without the rank", () => {
        const ranks = new TaxonRanks([{ id: 817, lineage: lineage(bacteroidesFragilis) }]);

        expect(ranks.species[500]).toBe(UNKNOWN);
        expect(ranks.family[500]).toBe(UNKNOWN);
    });

    it("takes the nearest rank above a family without a phylum", () => {
        const ranks = new TaxonRanks([{
            id: 10, lineage: lineage({ [NcbiRank.Domain]: 2, [NcbiRank.Class]: 7, [NcbiRank.Order]: -1, [NcbiRank.Family]: 9 })
        }]);

        expect(ranks.phylum[9]).toBe(7);
    });

    it("reads -1 as no taxon and another negative id as the taxon itself", () => {
        const ranks = new TaxonRanks([{ id: 10, lineage: lineage({ [NcbiRank.Genus]: -1, [NcbiRank.Species]: -10 }) }]);

        expect(ranks.species[10]).toBe(10);
        expect(ranks.genus[10]).toBe(0);
    });
});
