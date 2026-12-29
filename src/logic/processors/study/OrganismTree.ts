import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import type { AmountRank } from "@/logic/processors/taxonomic/RankAmounts";
import type { TaxonPart } from "./StudyParts";

/** The ranks of the tree, from high to low. */
export const TREE_RANKS = ["domain", "phylum", "class", "order", "family", "genus", "species"] as const satisfies AmountRank[];

/** A taxon with all that is in it, for a picture of the whole tree. */
export interface OrganismNode {
    id: NcbiId;
    name: string;
    /** The average share of both groups, or what is in it when that is more. */
    count: number;
    /** The part of the count that is in none of the children. */
    selfCount: number;
    children: OrganismNode[];
    extra: {
        rank: AmountRank | "root";
        /** The average share of each group. */
        averages: [number, number];
        /** The result of the test. */
        change?: Pick<AmountChange<NcbiId>, "change" | "isClear">;
    };
}

/** The id of the root of the taxonomy. */
export const ROOT = 1;

/**
 * The taxa of all ranks as one tree. A taxon is below the lowest higher rank at which we know where it belongs. What
 * is known at one rank and not at the one below it is in the count of the taxon, and in none of its children.
 *
 * @param taxaOf the taxa of a rank, with their share of the whole sample
 * @param taxonAt the id of the taxon at a rank that a taxon is in, or 0
 */
export function organismTree(
    taxaOf: (rank: AmountRank) => { parts: TaxonPart[], changes?: AmountChange<NcbiId>[] },
    taxonAt: (id: NcbiId, rank: NcbiRank) => NcbiId,
    nameOf: (id: NcbiId) => string
): OrganismNode {
    const node = (id: NcbiId, name: string, extra: OrganismNode["extra"]): OrganismNode => ({
        id, name, count: d3.mean(extra.averages)!, selfCount: 0, children: [], extra
    });
    const root = node(ROOT, "All organisms", { rank: "root", averages: [1, 1] });
    const higher: Map<NcbiId, OrganismNode>[] = [];

    for (const rank of TREE_RANKS) {
        const { parts, changes = [] } = taxaOf(rank);
        const changeOf = new Map(changes.map(change => [change.key, change]));
        const nodes = new Map(parts.map(({ id, averages }) =>
            [id, node(id, nameOf(id), { rank, averages, change: changeOf.get(id) })]));
        for (const [id, child] of nodes) {
            const parent = d3.reverse(higher).map((above, i) =>
                above.get(taxonAt(id, TREE_RANKS[higher.length - 1 - i] as NcbiRank))).find(above => above);
            (parent ?? root).children.push(child);
        }
        higher.push(nodes);
    }
    addUp(root);
    return root;
}

function addUp(node: OrganismNode) {
    node.children.forEach(addUp);
    const inChildren = d3.sum(node.children, ({ count }) => count);
    node.count = Math.max(node.count, inChildren);
    node.selfCount = node.count - inChildren;
}

/** The name of what has no known name. */
export const UNNAMED = "No known name";
/** From this part of a taxon on, what has no known name has a place in a picture. */
const MIN_UNNAMED = 0.01;

/** A node of a picture. What has no known name has no id. */
export interface PictureNode extends Pick<OrganismNode, "name" | "count" | "selfCount"> {
    id?: NcbiId;
    children: PictureNode[];
    extra: Partial<OrganismNode["extra"]>;
}

/**
 * The same tree, in which the part of a taxon that is in none of its children is a child too. So the children together
 * are as large as the taxon.
 */
export function withUnnamed(node: OrganismNode): PictureNode {
    const { children, count, selfCount } = node;
    const hasUnnamed = children.length > 0 && selfCount >= MIN_UNNAMED * count;
    const rank = TREE_RANKS.find(rank => children.some(child => child.extra.rank === rank));
    return {
        ...node,
        children: [
            ...children.map(withUnnamed),
            ...hasUnnamed ? [{ name: UNNAMED, count: selfCount, selfCount, children: [], extra: { rank } }] : []
        ]
    };
}

/** The same tree with only these ranks. What is in a taxon of another rank goes to the taxon above it. */
export function onlyRanks(node: OrganismNode, ranks: AmountRank[]): OrganismNode {
    const all = node.children.map(child => onlyRanks(child, ranks));
    const isKept = ({ extra }: OrganismNode) => ranks.some(rank => rank === extra.rank);
    return {
        ...node,
        selfCount: node.selfCount + d3.sum(all.filter(child => !isKept(child)), ({ selfCount }) => selfCount),
        children: all.flatMap(child => isKept(child) ? [child] : child.children)
    };
}

/** The taxa of a rank that are in a taxon, on all levels below it. */
export const membersAt = ({ children }: OrganismNode, rank: AmountRank): OrganismNode[] =>
    children.flatMap(child => [...child.extra.rank === rank ? [child] : [], ...membersAt(child, rank)]);

/** Which clear changes there are below a taxon, on all levels. */
export function changesInside({ children }: OrganismNode): { more: boolean, less: boolean } {
    const all = children.map(child => {
        const { more, less } = changesInside(child);
        const own = child.extra.change?.isClear ? child.extra.change.change : 0;
        return { more: more || own > 0, less: less || own < 0 };
    });
    return { more: all.some(({ more }) => more), less: all.some(({ less }) => less) };
}

/** The taxon with this id in the tree. */
export function findNode(node: OrganismNode, id: NcbiId): OrganismNode | undefined {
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
