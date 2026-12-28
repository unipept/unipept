import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import GroupComparison from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { withPathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { addUp } from "./SampleRows";
import type { Study, StudyPeptide } from "./StudyAnalysis";
import { sampleShares } from "./StudyParts";
import type { SampleShares } from "./StudyParts";

const PATHWAY_PREFIX = "KEGG:";

/** Where a peptide comes from. */
export interface Microbe {
    /** Not there when only the family is known. */
    species?: NcbiId;
    /** 0 when it is not known. */
    family: NcbiId;
}

/** The peptides that can only come from microbes, with their pathways. */
export interface MicrobePathways {
    peptides: StudyPeptide[];
    comparison: GroupComparison;
    /** The share that amounts have of all these peptides together. */
    sharesOf: (amounts: Float64Array) => SampleShares;
    /** For every pathway the places of its peptides in the list, and their amounts together. */
    perPathway: Map<string, { places: number[], amounts: Float64Array }>;
    /** The changes of the pathways, the most certain one first. A pathway that is rare in both groups is left out. */
    changes: AmountChange<string>[];
    /** Adds up the amounts of peptides per microbe. Every microbe has a number that `microbeOf` understands. */
    microbesOf: (peptides: StudyPeptide[]) => Map<number, Float64Array>;
    microbeOf: (key: number) => Microbe;
}

interface MicrobePathwaysInput {
    study: Study;
    pathways: EnzymePathways;
    /** The places of the samples of the first group in the amounts. */
    first: number[];
    second: number[];
    /** Divides the amounts of a peptide over its species. */
    amountsPerSpecies: (peptide: StudyPeptide) => [NcbiId, Float64Array][];
}

/**
 * The pathways of all microbes together. A peptide that a microbe shares with an animal or a plant is left out, because
 * it can come from the host.
 *
 * @returns nothing when a sample has no such peptides
 */
export function microbePathways(
    { study, pathways, first, second, amountsPerSpecies }: MicrobePathwaysInput
): MicrobePathways | undefined {
    const peptides = withPathways(study.peptides.filter(isOfMicrobes(study.animalsAndPlants)), pathways, () => 0);
    const amountsOf = (rows: Float64Array[]) => addUp(study.totals.length, rows);
    const totals = amountsOf(peptides.map(({ amounts }) => amounts));
    if (![...first, ...second].every(sample => totals[sample] > 0)) {
        return undefined;
    }

    const comparison = new GroupComparison(totals, first, second);
    const perPathway = d3.rollup(
        peptides.flatMap((peptide, place) => pathwaysOf(peptide).map(pathway => ({ pathway, place }))),
        all => {
            const places = all.map(({ place }) => place);
            return { places, amounts: amountsOf(places.map(place => peptides[place].amounts)) };
        },
        ({ pathway }) => pathway
    );
    // A species has its id as number, and a family of which the species is not known has its id with a minus
    const familyOfSpecies = new Map(peptides.filter(({ family }) => family !== 0)
        .flatMap(({ species, family }) => species.map(id => [id, family])));
    return {
        peptides,
        comparison,
        sharesOf: amounts => sampleShares(amounts, totals, first, second),
        perPathway,
        changes: comparison.changes([...perPathway].map(([pathway, { amounts }]) => [pathway, amounts])),
        microbesOf: of => d3.rollup(
            of.flatMap(peptide => peptide.species.length > 0
                ? amountsPerSpecies(peptide)
                : [[-peptide.family, peptide.amounts] as const]),
            parts => amountsOf(parts.map(([, amounts]) => amounts)),
            ([key]) => key
        ),
        microbeOf: key => key > 0 ? { species: key, family: familyOfSpecies.get(key) ?? 0 } : { family: -key }
    };
}

export const pathwaysOf = ({ annotations }: StudyPeptide): string[] =>
    annotations.filter(annotation => annotation.startsWith(PATHWAY_PREFIX));

/** Whether a peptide can only come from microbes, as far as is known. */
const isOfMicrobes = (animalsAndPlants: Set<NcbiId>) => (
    { species, family, isAnimalOrPlant }: StudyPeptide
): boolean => !isAnimalOrPlant && ![...species, family].some(id => animalsAndPlants.has(id));
