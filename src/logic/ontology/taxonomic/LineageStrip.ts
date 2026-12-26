import type { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import NcbiTreeNode from "@/logic/ontology/taxonomic/NcbiTreeNode";

export type LineageTaxon = Pick<NcbiTaxon, "id" | "name" | "rank">;

/** A rank that all matched proteins share. */
export interface LineageStep extends LineageTaxon {
    /** Whether this step is the lowest common ancestor. */
    lca: boolean;
}

/** The taxa directly below the lowest common ancestor in the tree of the result. */
export interface LineageBelow {
    count: number;
    /** The rank of these taxa in the plural or the singular, or "taxa" when their ranks differ. */
    label: string;
}

export interface LineageStrip {
    steps: LineageStep[];
    below: LineageBelow | undefined;
}

const ROOT_ID = 1;

/**
 * The steps of the common lineage, from the highest rank down to the lowest common ancestor, and the taxa directly
 * below the lowest common ancestor in the tree. When the lowest common ancestor is the root, the only step is the root.
 */
export function lineageStrip(
    commonLineage: (number | null)[],
    lca: number,
    getTaxon: (id: number) => LineageTaxon | undefined,
    tree: NcbiTreeNode | undefined
): LineageStrip {
    const taxa = lca === ROOT_ID ? [] : commonLineage
        .map(id => id === null ? undefined : getTaxon(id))
        .filter((taxon): taxon is LineageTaxon => taxon !== undefined);

    const steps: LineageStep[] = taxa.length === 0
        ? [{ id: ROOT_ID, name: "root", rank: "no shared rank", lca: true }]
        : taxa.map((taxon, index) => ({ id: taxon.id, name: taxon.name, rank: taxon.rank, lca: index === taxa.length - 1 }));

    const node = tree ? findNode(tree, lca) : undefined;
    const children = node?.children ?? [];

    return {
        steps,
        below: children.length === 0 ? undefined : { count: children.length, label: belowLabel(children) }
    };
}

function belowLabel(children: NcbiTreeNode[]): string {
    const ranks = new Set(children.map(child => child.extra.rank as string));
    const [rank] = ranks;
    if (ranks.size === 1 && rank && rank !== "no rank") {
        return children.length === 1 ? rank : pluralRank(rank);
    }
    return children.length === 1 ? "taxon" : "taxa";
}

/** The plural of an NCBI rank, such as genera for genus. Only the last word of a rank changes. */
export function pluralRank(rank: string): string {
    const plurals: [string, string][] = [
        ["species", "species"],
        ["genus", "genera"],
        ["phylum", "phyla"],
        ["forma", "formae"],
        ["varietas", "varietates"],
        ["y", "ies"],
        ["ss", "sses"]
    ];
    for (const [singular, plural] of plurals) {
        if (rank.endsWith(singular)) {
            return rank.slice(0, rank.length - singular.length) + plural;
        }
    }
    return `${rank}s`;
}

function findNode(node: NcbiTreeNode, id: number): NcbiTreeNode | undefined {
    if (node.id === id) {
        return node;
    }
    for (const child of node.children) {
        const found = findNode(child, id);
        if (found) {
            return found;
        }
    }
    return undefined;
}
