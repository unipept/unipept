import * as d3 from "d3";
import type { EcInfo, PathwayInfo } from "@/logic/communicators/PathwayPilotCommunicator";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";

/** For every enzyme, without the prefix "EC:", the ids of its pathways. */
export type EnzymePathways = Map<string, string[]>;

/** Their pathways hold nearly everything, or are not about the work of microbes. */
const LEFT_OUT = new Set(["Global and overview maps", "Human Diseases"]);

/** With fewer enzymes, a pathway tells nothing that the enzymes themselves do not tell. */
const MIN_ENZYMES = 3;

const ENZYME_PREFIX = "EC:";
const PATHWAY_PREFIX = "KEGG:";

/** The pathways that can be compared, from the lists of PathwayPilot. */
export function enzymePathways(enzymes: Map<string, EcInfo>, pathways: Map<string, PathwayInfo>): EnzymePathways {
    const isUsed = (id: string) => {
        const { category = "", subCategory = "" } = pathways.get(id) ?? {};
        return !LEFT_OUT.has(category) && !LEFT_OUT.has(subCategory);
    };
    return new Map([...enzymes].map(([enzyme, info]) => [enzyme, info.pathways.map(({ id }) => id).filter(isUsed)]));
}

/**
 * Adds the pathways of its enzymes to the annotations of every peptide, for example "KEGG:map00010". A family has a
 * pathway when its peptides have at least three of the enzymes.
 *
 * @param groupOf gives another group than the family, for example the same one for all peptides
 */
export function withPathways<T extends { family: NcbiId, annotations: string[] }>(
    peptides: T[],
    pathways: EnzymePathways,
    groupOf: (peptide: T) => NcbiId = ({ family }) => family
): T[] {
    return [...d3.group(peptides, groupOf).values()].flatMap(members => {
        const enzymes = new Map<string, Set<string>>();
        for (const enzyme of new Set(members.flatMap(enzymesOf))) {
            for (const pathway of pathways.get(enzyme) ?? []) {
                enzymes.set(pathway, (enzymes.get(pathway) ?? new Set()).add(enzyme));
            }
        }
        return members.map(peptide => {
            const own = new Set(enzymesOf(peptide)
                .flatMap(enzyme => pathways.get(enzyme) ?? [])
                .filter(pathway => enzymes.get(pathway)!.size >= MIN_ENZYMES)
                .map(pathway => PATHWAY_PREFIX + pathway));
            return { ...peptide, annotations: [...peptide.annotations, ...own] };
        });
    });
}

/** The enzyme that at least three quarters of the peptides of a pathway have, if there is one. */
export function mainEnzyme(
    peptides: { annotations: string[] }[],
    pathway: string,
    pathways: EnzymePathways
): string | undefined {
    const id = pathway.replace(PATHWAY_PREFIX, "");
    const counts = d3.rollup(
        peptides.flatMap(enzymesOf).filter(enzyme => pathways.get(enzyme)?.includes(id)), all => all.length, enzyme => enzyme
    );
    const [enzyme, count] = d3.greatest(counts, ([, count]) => count) ?? ["", 0];
    return count >= 0.75 * peptides.length ? ENZYME_PREFIX + enzyme : undefined;
}

const enzymesOf = ({ annotations }: { annotations: string[] }) => annotations
    .filter(annotation => annotation.startsWith(ENZYME_PREFIX))
    .map(annotation => annotation.slice(ENZYME_PREFIX.length));
