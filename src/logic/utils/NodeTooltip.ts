import type { DataNodeLike } from "unipept-visualizations";
import { formatNumber } from "@/logic/utils/Formatting";

/** The counts of a node in the tooltip of a tree visualisation, in the given singular and plural unit. */
export function nodeTooltip(node: Partial<Pick<DataNodeLike, "count" | "selfCount">>, [one, many]: [string, string] = ["sequence", "sequences"]): string {
    const counted = (count = 0) => `${formatNumber(count)} ${count === 1 ? one : many}`;
    return `${counted(node.selfCount)} specific to this level<br/>${counted(node.count)} specific to this level or lower`;
}
