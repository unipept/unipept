import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { AmountChange, AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import type { MicrobePathways } from "./MicrobePathways";
import { addUp } from "./SampleRows";
import type { StudyPeptide } from "./StudyAnalysis";
import { sampleShares } from "./StudyParts";
import type { SampleShares } from "./StudyParts";

/** The part of an enzyme that one species or family makes, as a share of the protein of all microbes. */
export interface EnzymeMaker {
    microbe: NcbiId;
    /** The average of each group. */
    averages: [number, number];
}

/** An enzyme in one family, compared with the rest of the family. */
export interface EnzymeOfFamily extends AnnotationChange {
    /** The average share of all protein of the family, in each group. */
    averages: [number, number];
}

/** The share that an enzyme has of the protein of all microbes. */
export interface EnzymeShare extends SampleShares {
    /** Such as "EC:2.4.1.1". */
    key: string;
    /** The number of peptides with this enzyme. */
    peptides: number;
    /**
     * Whether it changes more than 1.2 times. Not there for an enzyme that is rare in both groups. For the enzymes of all
     * microbes together, the question whether it changes at all would mark too many real but very small changes.
     */
    change?: Omit<AmountChange<unknown>, "key">;
    /** The largest one first. Together they can be less than the enzyme, because some makers are not known. */
    species: EnzymeMaker[];
    families: EnzymeMaker[];
    /** The families in which it could be tested, the largest one first. */
    inFamilies: EnzymeOfFamily[];
}

/** The test is whether an enzyme changes more than this. */
export const TESTED_TIMES = 1.2;

interface EnzymeSharesInput {
    community: MicrobePathways;
    /** The changes of the enzymes in every family. */
    changes: AnnotationChange[];
    /** The peptides that were compared within their family. */
    peptides: StudyPeptide[];
    /** The places of the samples of the first group in the amounts. */
    first: number[];
    second: number[];
}

/** How much there is of every enzyme that is seen, who makes it, and in which families it changes. */
export function enzymeShares({ community, changes, peptides, first, second }: EnzymeSharesInput): EnzymeShare[] {
    const { comparison, sharesOf, microbesOf, microbeOf } = community;
    const compared = [...first, ...second];
    const holders = d3.group(
        community.peptides
            .filter(({ amounts }) => compared.some(sample => amounts[sample] > 0))
            .flatMap(peptide => peptide.annotations.filter(isEnzyme).map(enzyme => ({ enzyme, peptide }))),
        ({ enzyme }) => enzyme
    );
    const amounts = new Map([...holders].map(([enzyme, own]) =>
        [enzyme, addUp(own[0].peptide.amounts.length, own.map(({ peptide }) => peptide.amounts))]));
    const tested = new Map(comparison.changes(amounts, Math.log2(TESTED_TIMES)).map(({ key, ...change }) => [key, change]));
    const inFamilies = d3.group(withFamilyShares(changes, peptides, first, second), ({ annotation }) => annotation);

    return [...holders].map(([key, own]): EnzymeShare => {
        const parts = [...microbesOf(own.map(({ peptide }) => peptide))].map(([microbe, amounts]) =>
            ({ ...microbeOf(microbe), averages: sharesOf(amounts).averages }));
        const makersOf = (kind: "species" | "family"): EnzymeMaker[] => {
            const makers = d3.rollups(
                parts.filter(({ [kind]: id }) => id),
                all => [0, 1].map(group => d3.sum(all, ({ averages }) => averages[group])) as [number, number],
                ({ [kind]: id }) => id!
            );
            return makers
                .map(([microbe, averages]) => ({ microbe, averages }))
                .filter(({ averages }) => d3.sum(averages) > 0)
                .sort((a, b) => Math.max(...b.averages) - Math.max(...a.averages));
        };
        return {
            key,
            ...sharesOf(amounts.get(key)!),
            peptides: own.length,
            change: tested.get(key),
            species: makersOf("species"),
            families: makersOf("family"),
            inFamilies: d3.sort(inFamilies.get(key) ?? [], ({ averages }) => -Math.max(...averages))
        };
    });
}

const isEnzyme = (annotation: string) => annotation.startsWith("EC:");

/** Adds the share that every enzyme has of its family. */
function withFamilyShares(
    changes: AnnotationChange[], peptides: StudyPeptide[], first: number[], second: number[]
): EnzymeOfFamily[] {
    const perFamily = d3.group(peptides, ({ family }) => family);
    return [...d3.group(changes, ({ family }) => family)].flatMap(([family, ofFamily]) => {
        const members = perFamily.get(family)!;
        const amountsOf = (own: StudyPeptide[]) => addUp(members[0].amounts.length, own.map(({ amounts }) => amounts));
        const totals = amountsOf(members);
        const perEnzyme = d3.group(
            members.flatMap(peptide => peptide.annotations.filter(isEnzyme).map(enzyme => ({ enzyme, peptide }))),
            ({ enzyme }) => enzyme
        );
        return ofFamily.map(change => {
            const own = perEnzyme.get(change.annotation)!.map(({ peptide }) => peptide);
            return { ...change, averages: sampleShares(amountsOf(own), totals, first, second).averages };
        });
    });
}
