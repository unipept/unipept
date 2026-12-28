import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { UNKNOWN } from "@/logic/ontology/taxonomic/TaxonRanks";
import type { AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { mainEnzyme } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { groupSimilarSets } from "./SimilarSets";
import type { StudyPeptide } from "./StudyAnalysis";
import { sampleShares } from "./StudyParts";
import type { SampleShares } from "./StudyParts";

/** The kinds of annotations, with the start of their codes. The pathways come from the enzymes. */
export const ANNOTATION_KINDS = ["EC", "GO", "IPR", "KEGG"] as const;
export type AnnotationKind = typeof ANNOTATION_KINDS[number];

/** Two names are together when their peptides are for a third the same, on average. */
const MIN_SIMILARITY = 0.33;
/** A species makes something mostly when at least this share of it comes from the species. */
const MAIN_SHARE = 0.5;
/** Below this share of the other group there is too little in a group to tell who makes it. */
const MIN_SHARE_OF_OTHER_GROUP = 0.1;

/** Which species makes the most of something, in each group. */
export interface Makers {
    /** Not there when no species makes at least half. A group with almost nothing has the species of the other one. */
    first?: NcbiId;
    second?: NcbiId;
    /** Whether the species of at least half of it is not known. */
    isUnknown: boolean;
}

/** An annotation that changes clearly. The shares are of all protein of its family. */
export interface FunctionChange extends AnnotationChange, SampleShares {
    kind: AnnotationKind;
    /** The number of peptides of the family with this annotation. */
    allPeptides: number;
    makers: Makers;
    /** For a pathway the enzyme that nearly all of its peptides have, if there is one. */
    mainEnzyme?: string;
}

/** A clear change of some proteins of one family, with all annotations that tell it. */
export interface ProteinChange {
    family: NcbiId;
    isMore: boolean;
    /** The number of peptides with at least one of the annotations. */
    peptides: number;
    /** The one that is most like the others comes first, then the most certain ones. */
    functions: FunctionChange[];
}

/** How many of the clear changes of a family go down, and how many go up. */
export interface FamilyChanges {
    id: NcbiId;
    less: number;
    more: number;
}

interface ProteinChangesInput {
    /** The peptides that are compared, with their pathways. */
    peptides: StudyPeptide[];
    changes: Record<AnnotationKind, AnnotationChange[]>;
    /** The places of the samples of the first group in the amounts. */
    first: number[];
    second: number[];
    /** Divides the amounts of a peptide over its species. */
    amountsPerSpecies: (peptide: StudyPeptide) => [NcbiId, Float64Array][];
    pathways: EnzymePathways;
}

/**
 * The clear changes, with the annotations of the same proteins together. One protein can have an enzyme number, a
 * pathway, GO terms and InterPro entries, and all of them change with it. Annotations are together when they are of one
 * family, change in the same direction, and are largely on the same peptides. Every clear change is in one of them.
 */
export function proteinChanges(
    { peptides, changes, first, second, amountsPerSpecies, pathways }: ProteinChangesInput
): ProteinChange[] {
    const compared = [...first, ...second];
    const seen = d3.group(
        peptides.filter(({ amounts }) => compared.some(sample => amounts[sample] > 0)), ({ family }) => family
    );
    const clear = ANNOTATION_KINDS.flatMap(kind =>
        changes[kind].filter(({ isClear }) => isClear).map(change => ({ ...change, kind })));

    return [...d3.group(clear, ({ family }) => family)].flatMap(([family, ofFamily]) => {
        const members = seen.get(family)!;
        const totals = addUp(members.map(({ amounts }) => amounts));
        const holders = holdersOf(members);

        const describe = (change: typeof ofFamily[number]): FunctionChange => {
            const own = holders.get(change.annotation)!.map(i => members[i]);
            return {
                ...change,
                ...sampleShares(addUp(own.map(({ amounts }) => amounts)), totals, first, second),
                allPeptides: own.length,
                makers: makersOf(own, amountsPerSpecies, amounts =>
                    sampleShares(amounts, totals, first, second).averages),
                mainEnzyme: change.kind === "KEGG" ? mainEnzyme(own, change.annotation, pathways) : undefined
            };
        };

        return [true, false].flatMap(isMore => {
            const reports = ofFamily
                .filter(({ change }) => change > 0 === isMore)
                .sort((a, b) => a.pValue - b.pValue || d3.ascending(a.annotation, b.annotation));
            const sets = reports.map(({ annotation }) => holders.get(annotation)!);
            return groupSimilarSets(sets, MIN_SIMILARITY).map(group => ({
                family,
                isMore,
                peptides: new Set(group.flatMap(i => sets[i])).size,
                functions: group.map(i => describe(reports[i]))
            }));
        });
    });
}

/** Counts the clear changes per family. The one with the most changes comes first. */
export function changesPerFamily(changes: Pick<ProteinChange, "family" | "isMore">[]): FamilyChanges[] {
    return [...d3.group(changes, ({ family }) => family)]
        .map(([id, all]) => ({
            id, less: all.filter(({ isMore }) => !isMore).length, more: all.filter(({ isMore }) => isMore).length
        }))
        .sort((a, b) => b.less + b.more - a.less - a.more);
}

/** For every annotation the places of the peptides that have it. */
function holdersOf(peptides: StudyPeptide[]): Map<string, number[]> {
    const result = new Map<string, number[]>();
    peptides.forEach(({ annotations }, i) => annotations.forEach(annotation => {
        const places = result.get(annotation) ?? [];
        result.set(annotation, places);
        places.push(i);
    }));
    return result;
}

/** @param averagesOf gives the average share of some amounts in each group */
function makersOf(
    peptides: StudyPeptide[],
    amountsPerSpecies: ProteinChangesInput["amountsPerSpecies"],
    averagesOf: (amounts: Float64Array) => [number, number]
): Makers {
    const rows = peptides.flatMap((peptide): [NcbiId, Float64Array][] =>
        peptide.species.length > 0 ? amountsPerSpecies(peptide) : [[UNKNOWN, peptide.amounts]]);
    const parts = d3.rollups(
        rows, ofSpecies => averagesOf(addUp(ofSpecies.map(([, amounts]) => amounts))), ([species]) => species
    );
    const totals = [0, 1].map(group => d3.sum(parts, ([, averages]) => averages[group]));
    // Each group tells who makes it there, unless it has almost nothing
    const tellers = [0, 1].map(group =>
        totals[group] < MIN_SHARE_OF_OTHER_GROUP * totals[1 - group] ? 1 - group : group);
    const [first, second] = tellers.map(group => {
        const mostly = parts.filter(([, averages]) => averages[group] >= MAIN_SHARE * totals[group]);
        return d3.greatest(mostly, ([species, averages]) => species === UNKNOWN ? 0 : averages[group])?.[0];
    });
    return {
        first: first === UNKNOWN ? undefined : first,
        second: second === UNKNOWN ? undefined : second,
        isUnknown: first === UNKNOWN && second === UNKNOWN
    };
}

function addUp(rows: Float64Array[]): Float64Array {
    const sums = new Float64Array(rows[0].length);
    rows.forEach(row => row.forEach((amount, sample) => sums[sample] += amount));
    return sums;
}
