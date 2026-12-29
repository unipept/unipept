import { describe, expect, it } from "vitest";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { HigherTaxa } from "@/logic/processors/taxonomic/RankAmounts";
import { divisionOverSpecies } from "@/logic/processors/taxonomic/SpeciesAmounts";
import { microbePathways } from "./MicrobePathways";
import { mainMakers, pathwayMakers } from "./PathwayMakers";
import type { PathwayMaker } from "./PathwayMakers";
import type { StudyPeptide } from "./StudyAnalysis";
import { noOtherRanks } from "../../../../tests/unit/noOtherRanks";

/** Two species of one family, a species of another one, and the host. */
const ALPHA = 11, BETA = 12, GAMMA = 21, HOST = 91, FAMILY = 10, OTHER_FAMILY = 20;
/** The families are of one order. Each species has a genus of its own, and the last one has no known genus. */
const ALPHAS = 110, BETAS = 120, ORDER = 1000;
const above = (genus: NcbiId): HigherTaxa => ({ genus, order: ORDER, class: 0, phylum: 0, domain: 2 });
const higherTaxa = new Map([[ALPHA, above(ALPHAS)], [BETA, above(BETAS)], [GAMMA, above(0)]]);

const ENZYMES = ["9.9.9.1", "9.9.9.2", "9.9.9.3"];
const pathways = new Map(ENZYMES.map((enzyme, i) => [enzyme, i < 2 ? ["map1"] : ["map1", "map2"]]));
pathways.set("7.7.7.1", ["map3"]).set("8.8.8.1", ["map2"]).set("8.8.8.2", ["map2"]);

const peptide = (species: NcbiId[], family: NcbiId, first: number, second: number, enzyme?: string): StudyPeptide => ({
    sequence: "PEPTIDE", species, family, isAnimalOrPlant: false, annotations: enzyme ? [`EC:${enzyme}`] : [],
    amounts: new Float64Array([first, 1.02 * first, 0.98 * first, second, 1.01 * second, 0.99 * second])
});

const makersOf = (peptides: StudyPeptide[]) => pathwayMakers(microbePathways({
    study: {
        peptides, nearMisses: new Map(), species: new Map(), families: new Map(), otherRanks: noOtherRanks(), otherRanksOfAll: noOtherRanks(), higherTaxa: new Map(), ownPeptides: new Map(),
        animalsAndPlants: new Set([HOST]), totals: new Float64Array(peptides[0].amounts.length),
        measured: new Float64Array(6), microbes: new Float64Array(6)
    },
    pathways, first: [0, 1, 2], second: [3, 4, 5], amountsPerSpecies: divisionOverSpecies(peptides)
})!, higherTaxa);
const shown = (makers: PathwayMaker[]) => makers.map(({ microbe, pathway, averages, change }) =>
    [microbe, pathway, ...averages.map(share => share.toFixed(2)), change?.isClear])
    .sort(([a, x], [b, y]) => String(x).localeCompare(String(y)) || Number(a) - Number(b));

describe("pathwayMakers", () => {
    // In each group, all microbes together are 1000
    const peptides = [
        peptide([ALPHA], FAMILY, 50, 150, "9.9.9.1"),
        peptide([BETA], FAMILY, 50, 150, "9.9.9.2"),
        // What two species share goes to them in the same parts as their own peptides
        peptide([ALPHA, BETA], FAMILY, 100, 100, "9.9.9.3"),
        // Of these, only the genus is known, and only the order
        { ...peptide([], FAMILY, 100, 100, "9.9.9.3"), higherTaxa: above(ALPHAS) },
        { ...peptide([], 0, 20, 20, "9.9.9.1"), higherTaxa: above(0) },
        peptide([GAMMA], OTHER_FAMILY, 100, 20, "8.8.8.1"),
        peptide([GAMMA], OTHER_FAMILY, 100, 20, "8.8.8.2"),
        peptide([GAMMA], OTHER_FAMILY, 480, 440),
        peptide([HOST], 90, 1000, 500, "9.9.9.1")
    ];
    const makers = makersOf(peptides);

    it("tells how much of every pathway each species makes", () => {
        expect(shown(makers.perRank.species)).toEqual([
            [ALPHA, "KEGG:map1", "0.10", "0.20", true], [BETA, "KEGG:map1", "0.10", "0.20", true],
            [ALPHA, "KEGG:map2", "0.05", "0.05", false], [BETA, "KEGG:map2", "0.05", "0.05", false],
            [GAMMA, "KEGG:map2", "0.20", "0.04", true]
        ]);
    });

    it("also counts for a family what has no species", () => {
        expect(shown(makers.perRank.family)).toEqual([
            [FAMILY, "KEGG:map1", "0.30", "0.50", true],
            [FAMILY, "KEGG:map2", "0.20", "0.20", false], [OTHER_FAMILY, "KEGG:map2", "0.20", "0.04", true]
        ]);
    });

    it("does the same for the other ranks, with the peptides that only a genus or an order has", () => {
        expect(shown(makers.perRank.genus).map(row => row.slice(0, 4))).toEqual([
            [ALPHAS, "KEGG:map1", "0.20", "0.30"], [BETAS, "KEGG:map1", "0.10", "0.20"],
            [ALPHAS, "KEGG:map2", "0.15", "0.15"], [BETAS, "KEGG:map2", "0.05", "0.05"]
        ]);
        // All microbes are of this order
        expect(shown(makers.perRank.order)).toEqual(makers.pathways.map(({ key, averages, change }) =>
            [ORDER, key, ...averages.map(share => share.toFixed(2)), change?.isClear]));
        expect([makers.perRank.class, makers.perRank.phylum]).toEqual([[], []]);
    });

    it("gives the share of every pathway in all microbes, the largest one first", () => {
        expect(makers.pathways.map(({ key, averages, change }) =>
            [key, ...averages.map(share => share.toFixed(2)), change?.isClear]
        )).toEqual([["KEGG:map1", "0.32", "0.52", true], ["KEGG:map2", "0.40", "0.24", true]]);
    });

    it("tests all species together, and the taxa of every other rank together", () => {
        const worst = (all: PathwayMaker[]) => Math.max(...all.map(({ change }) => change!.pValue));
        const corrected = (all: PathwayMaker[]) => all.map(({ change }) => change!.correctedPValue);

        expect(Math.max(...corrected(makers.perRank.species))).toBeCloseTo(worst(makers.perRank.species), 10);
        const best = makers.perRank.species.find(({ microbe }) => microbe === GAMMA)!.change!;
        expect(best.correctedPValue).toBeCloseTo(5 * best.pValue, 10);
        const bestFamily = makers.perRank.family.find(({ microbe }) => microbe === OTHER_FAMILY)!.change!;
        expect(bestFamily.correctedPValue).toBeCloseTo(3 * bestFamily.pValue, 10);
        expect(Math.max(...corrected(makers.perRank.genus))).toBeCloseTo(worst(makers.perRank.genus), 10);
    });

    it("leaves out what is only in samples that are not compared", () => {
        const inOthers = (own: StudyPeptide, amount: number): StudyPeptide =>
            ({ ...own, amounts: new Float64Array([...own.amounts, amount]) });
        const { pathways: shares, perRank: { species } } = makersOf([
            ...peptides.map(own => inOthers(own, 100)),
            inOthers(peptide([31], 30, 0, 0, "7.7.7.1"), 100),
            // Alpha has peptides of its own in every compared sample, so nothing of this one is for the other species
            inOthers(peptide([ALPHA, 32], FAMILY, 100, 100, "9.9.9.1"), 100),
            inOthers(peptide([32], FAMILY, 0, 0), 100)
        ]);

        expect(shares.map(({ key }) => key)).toEqual(["KEGG:map1", "KEGG:map2"]);
        expect(new Set(species.map(({ microbe }) => microbe))).toEqual(new Set([ALPHA, BETA, GAMMA]));
    });

    it("does not test what is rare in both groups", () => {
        const { perRank: { species } } = makersOf([...peptides, peptide([31], 30, 1, 2, "9.9.9.1")]);

        expect(species.find(({ microbe }) => microbe === 31)!.change).toBeUndefined();
    });
});

describe("mainMakers", () => {
    const part = (species: NcbiId | undefined, family: NcbiId, number: number, making: number) =>
        ({ species, family, number, making });

    it("finds who is behind most of what was added, and of what was lost", () => {
        expect(mainMakers([
            // Beta makes more, although this pathway as a whole shrinks
            { contributions: [part(ALPHA, FAMILY, -4, -2), part(BETA, FAMILY, 2, 1)], unknown: 0 },
            { contributions: [part(ALPHA, FAMILY, 2, -1), part(GAMMA, OTHER_FAMILY, 5, -1)], unknown: 2 }
        ])).toEqual({
            added: { species: GAMMA, family: OTHER_FAMILY, part: 0.4 }, lost: { species: ALPHA, family: FAMILY, part: 1 }
        });
    });

    it("can also be the unknown species of a family, but not what nobody knows", () => {
        expect(mainMakers([
            { contributions: [part(undefined, FAMILY, 3, 0), part(ALPHA, FAMILY, 1, 0)], unknown: 6 }
        ])).toEqual({ added: { species: undefined, family: FAMILY, part: 0.3 }, lost: undefined });
        expect(mainMakers([{ contributions: [], unknown: 1 }])).toEqual({});
    });
});
