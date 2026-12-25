import type { DataNodeLike } from "unipept-visualizations";

/** A node of a visualisation: the visualisation keeps the id of the data, or gives the node an id of its own. */
export interface BranchNode {
    id?: number;
    name?: string;
}

/**
 * The colour of each branch of a tree: each child of the root starts a branch with the next colour, most counts first
 * as in the icicle. A node is found by the id of its data, or by its name when the data has no id, as the nodes of an
 * EC tree. A node that is not found gets the next colour that no branch has, and keeps it.
 */
export function branchColors(root: DataNodeLike, colors: string[]): (node: BranchNode) => string {
    const children = (root.children ?? []).slice().sort((a, b) => b.count - a.count);
    const byId = new Map<number, number>();
    const byName = new Map<string, number>();
    children.forEach((child, index) => {
        if (child.id !== undefined) {
            byId.set(child.id, index);
        }
        if (child.name !== undefined && !byName.has(child.name)) {
            byName.set(child.name, index);
        }
    });

    let next = children.length;
    return node => {
        let index = (node.id !== undefined ? byId.get(node.id) : undefined)
            ?? (node.name !== undefined ? byName.get(node.name) : undefined);
        if (index === undefined) {
            index = next++;
            if (node.id !== undefined) {
                byId.set(node.id, index);
            }
        }
        return colors[index % colors.length];
    };
}
