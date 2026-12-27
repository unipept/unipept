import { describe, expect, it } from "vitest";
import AnnotationVote, { nearMissAnnotations } from "./AnnotationVote";
import TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";

const EC = "EC:3.2.2.5";
const GO = "GO:0003953";
const OTHER_GO = "GO:0005737";
const IPR = "IPR:IPR029035";

// Taxon 11 is a strain of species 1. The taxa from 50 on have no species.
const inSpecies = (id: number, species: number | null) =>
    ({ id, lineage: Object.values(NcbiRank).map(rank => rank === NcbiRank.Species ? species : null) as number[] });
const WITHOUT_SPECIES = [50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60];
const ranks = new TaxonRanks([
    inSpecies(1, 1), inSpecies(11, 1), inSpecies(2, 2), inSpecies(3, 3), ...WITHOUT_SPECIES.map(id => inSpecies(id, null))
]);
const NOT_IN_ONTOLOGY = 40;

/** This many peptides that all match the same taxa. */
const peptides = (count: number, ...taxa: number[]): number[][] => Array(count).fill(taxa);

/** The answer of the API for a peptide, from the annotations of its taxa. The number of proteins plays no part. */
const peptide = (...annotated: [taxa: number[], codes: string[]][]) => {
    const codes = [...new Set(annotated.flatMap(([, own]) => own))].sort();
    return {
        fa: { counts: { all: 0, EC: 0, GO: 0, IPR: 0 }, data: Object.fromEntries(codes.map(code => [code, 0])) },
        taxa_fa: annotated.map(([taxa, own]) => ({ taxa, annotations: own.map(code => codes.indexOf(code)) }))
    };
};

describe("AnnotationVote", () => {
    it("lets every species vote with its weight in the samples", () => {
        const answer = peptide([[1], [GO]], [[2], [OTHER_GO]]);

        expect(new AnnotationVote(ranks, [...peptides(90, 1), ...peptides(10, 2)]).annotationsOf(answer)).toEqual([GO, OTHER_GO]);
        expect(new AnnotationVote(ranks, [...peptides(91, 1), ...peptides(9, 2)]).annotationsOf(answer)).toEqual([GO]);
    });

    it("divides the vote of a peptide over its species", () => {
        const answer = peptide([[1], [GO]], [[2], [OTHER_GO]]);

        // Species 2 has 20 halves of the 100 votes. The strain does not give species 1 a second part
        const ofTwo = new AnnotationVote(ranks, [...peptides(80, 1), ...peptides(20, 1, 11, 2)]);
        expect(ofTwo.annotationsOf(answer)).toEqual([GO, OTHER_GO]);

        // Species 2 has 20 thirds, which is less than 10%
        const ofThree = new AnnotationVote(ranks, [...peptides(80, 1), ...peptides(20, 1, 2, 3)]);
        expect(ofThree.annotationsOf(answer)).toEqual([GO]);

        // The taxa without a species, or that are not in the ontology, take no part of the 10 votes
        const ofOne = new AnnotationVote(ranks, [...peptides(90, 1), ...peptides(10, 2, 50, NOT_IN_ONTOLOGY)]);
        expect(ofOne.annotationsOf(answer)).toEqual([GO, OTHER_GO]);
    });

    it("keeps an EC number with 5% of the votes of all species, also those without an EC number", () => {
        const answer = peptide([[1], []], [[2], [EC]]);

        expect(new AnnotationVote(ranks, [...peptides(95, 1), ...peptides(5, 2)]).annotationsOf(answer)).toEqual([EC]);
        expect(new AnnotationVote(ranks, [...peptides(96, 1), ...peptides(4, 2)]).annotationsOf(answer)).toEqual([]);
    });

    it.each([GO, IPR])("leaves a species without a %s out of the vote on that kind", code => {
        const vote = new AnnotationVote(ranks, [...peptides(99, 1), ...peptides(1, 2)]);

        expect(vote.annotationsOf(peptide([[1], [EC]], [[2], [EC, code]]))).toEqual([EC, code]);
    });

    it("keeps an InterPro entry with 10% of the votes", () => {
        const answer = peptide([[1], ["IPR:IPR000001"]], [[2], [IPR]]);

        expect(new AnnotationVote(ranks, [...peptides(90, 1), ...peptides(10, 2)]).annotationsOf(answer)).toContain(IPR);
        expect(new AnnotationVote(ranks, [...peptides(91, 1), ...peptides(9, 2)]).annotationsOf(answer)).not.toContain(IPR);
    });

    it("keeps an annotation with exactly 10% of the votes when their sum is rounded", () => {
        // Species 1 has 10 votes, and 90 others have one each
        const others = Array.from({ length: 90 }, (_, i) => 100 + i);
        const vote = new AnnotationVote(
            new TaxonRanks([...[1, ...others].map(id => inSpecies(id, id)), ...WITHOUT_SPECIES.map(id => inSpecies(id, null))]),
            [...peptides(10, 1), ...others.map(id => [id])]
        );

        expect(vote.annotationsOf(peptide([[1], [GO]], [[...others, ...WITHOUT_SPECIES], [OTHER_GO]]))).toEqual([GO, OTHER_GO]);

        // Ten species that all have two tenths of a vote
        const ten = others.slice(0, 10);
        const equal = new AnnotationVote(new TaxonRanks(ten.map(id => inSpecies(id, id))), peptides(2, ...ten));
        expect(equal.annotationsOf(peptide([[ten[0]], [GO]], [ten.slice(1), [OTHER_GO]]))).toEqual([GO, OTHER_GO]);
    });

    it("counts a species once for an annotation, however many of its strains have it", () => {
        // Species 1 has 9 votes in all, not 9 for each of its two taxa
        const vote = new AnnotationVote(ranks, [...peptides(9, 1), ...peptides(91, 2)]);
        const answer = peptide([[1], [GO, IPR]], [[11], [GO]], [[2], [OTHER_GO]]);

        expect(vote.annotationsOf(answer)).toEqual([OTHER_GO, IPR]);
    });

    it("gives a species the annotations of all its strains", () => {
        const vote = new AnnotationVote(ranks, peptides(10, 1));

        expect(vote.annotationsOf(peptide([[1], [GO]], [[11], [OTHER_GO]]))).toEqual([GO, OTHER_GO]);
    });

    it("gives a taxon without a species almost no vote, but enough when it is alone", () => {
        const vote = new AnnotationVote(ranks, peptides(1, 1, 50));

        expect(vote.annotationsOf(peptide([[1], [GO]], [[50], [OTHER_GO]]))).toEqual([GO]);
        expect(vote.annotationsOf(peptide([[50], [OTHER_GO]]))).toEqual([OTHER_GO]);
    });

    it("lets every taxon without a species vote on its own", () => {
        const [first, ...others] = WITHOUT_SPECIES;
        const vote = new AnnotationVote(ranks, []);

        expect(vote.annotationsOf(peptide([[first], [GO]], [others, [OTHER_GO]]))).toEqual([OTHER_GO]);
    });

    it("ignores taxa that are not in the ontology", () => {
        const vote = new AnnotationVote(ranks, peptides(10, 1, NOT_IN_ONTOLOGY, 5_000_000));

        expect(vote.annotationsOf(peptide([[1], [GO]], [[NOT_IN_ONTOLOGY, 5_000_000], [OTHER_GO]]))).toEqual([GO]);
    });

    it("gives no annotations to a peptide without any", () => {
        expect(new AnnotationVote(ranks, peptides(10, 1)).annotationsOf(peptide([[1], []]))).toEqual([]);
    });
});

describe("nearMissAnnotations", () => {
    it("keeps the annotations on 25% of the proteins that have an annotation of that kind", () => {
        const fa = {
            counts: { all: 100, EC: 4, GO: 8, IPR: 100 },
            data: { [EC]: 1, [GO]: 2, [OTHER_GO]: 1, [IPR]: 24 }
        };

        expect(nearMissAnnotations({ fa })).toEqual([EC, GO]);
    });
});
