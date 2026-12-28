import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";

/** The number of species, or families, with a colour of their own. More colours are hard to tell apart. */
export const COLORS = 8;

/** The colour of all taxa without a colour of their own, together. */
export const OTHER_COLOR = "var(--ui-taxon-other)";

/** The colour of what comes from an unknown species or family. */
export const UNKNOWN_COLOR = "var(--ui-border)";

/** The colour of a species or family, given its place in the list that starts with the largest one. Only those have one. */
export const taxonColor = (place: number): string | undefined =>
    place < COLORS ? `var(--ui-taxon-${place + 1})` : undefined;

/** The colours of the largest species or families of a list that starts with the largest one. */
export const taxonColors = (taxa: { id: NcbiId }[]): Map<NcbiId, string> =>
    new Map(taxa.slice(0, COLORS).map(({ id }, place) => [id, taxonColor(place)!]));
