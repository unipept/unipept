import type { CompoundInfo, EcInfo, PathwayInfo } from "@/logic/communicators/PathwayPilotCommunicator";

/** What PathwayPilot knows about the pathways, enzymes and substances, by their ids. */
export interface PathwayMappings {
    pathwayMapping?: Map<string, PathwayInfo>;
    ecMapping?: Map<string, EcInfo>;
    compoundMapping?: Map<string, CompoundInfo>;
}

/** The names with the id, such as "ethanol (C00469)", or the id alone. */
const named = (id: string, names: string[] = []) => names.length > 0 ? names.map(name => `${name} (${id})`) : [id];

/**
 * What a pathway can be found by, next to its name: the group of pathways that it is in, these enzymes and its
 * substances.
 *
 * @param enzymes the EC numbers of the enzymes of the pathway that the user can search for
 */
export function pathwayKeywords(
    pathway: string, enzymes: string[], { pathwayMapping, ecMapping, compoundMapping }: PathwayMappings
): string[] {
    const { category = "", subCategory = "", compoundIds = [] } = pathwayMapping?.get(pathway) ?? {};
    return [
        ...[subCategory, category].filter(Boolean),
        ...enzymes.flatMap(number => named(number, ecMapping?.get(number)?.names)),
        ...compoundIds.flatMap(id => named(id, compoundMapping?.get(id)?.names))
    ];
}
