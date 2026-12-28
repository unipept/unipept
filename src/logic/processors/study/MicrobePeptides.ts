import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { withPathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { Study, StudyPeptide } from "./StudyAnalysis";

/**
 * The peptides of all microbes together, with their pathways. A peptide that a microbe shares with an animal or a plant
 * is left out, because it can come from the host.
 */
export const microbePeptides = (
    { peptides, animalsAndPlants }: Pick<Study, "peptides" | "animalsAndPlants">, pathways: EnzymePathways
): StudyPeptide[] => withPathways(peptides.filter(isOfMicrobes(animalsAndPlants)), pathways, () => 0);

/** Whether a peptide can only come from microbes, as far as is known. */
const isOfMicrobes = (animalsAndPlants: Set<NcbiId>) => (
    { species, family, isAnimalOrPlant }: StudyPeptide
): boolean => !isAnimalOrPlant && ![...species, family].some(id => animalsAndPlants.has(id));
