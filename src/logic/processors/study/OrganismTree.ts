import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import type { AmountRank } from "@/logic/processors/taxonomic/RankAmounts";
import type { TaxonPart } from "./StudyParts";

/** The ranks of the tree below the domains, from high to low. */
export const TREE_RANKS = ["phylum", "class", "order", "family", "genus", "species"] as const satisfies AmountRank[];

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
        rank: AmountRank | "domain" | "root";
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
    const domains = new Map<NcbiId, OrganismNode>();
    const higher: Map<NcbiId, OrganismNode>[] = [];

    for (const rank of TREE_RANKS) {
        const { parts, changes = [] } = taxaOf(rank);
        const changeOf = new Map(changes.map(change => [change.key, change]));
        const nodes = new Map(parts.map(({ id, averages }) =>
            [id, node(id, nameOf(id), { rank, averages, change: changeOf.get(id) })]));
        for (const [id, child] of nodes) {
            const parent = d3.reverse(higher).map((above, i) =>
                above.get(taxonAt(id, TREE_RANKS[higher.length - 1 - i] as NcbiRank))).find(above => above);
            (parent ?? domainOf(id)).children.push(child);
        }
        higher.push(nodes);
    }
    for (const { children, extra } of domains.values()) {
        extra.averages = [0, 1].map(group => d3.sum(children, child => child.extra.averages[group])) as [number, number];
    }
    addUp(root);
    return root;

    function domainOf(id: NcbiId): OrganismNode {
        const domain = taxonAt(id, NcbiRank.Domain);
        if (domain === 0) {
            return root;
        }
        if (!domains.has(domain)) {
            domains.set(domain, node(domain, nameOf(domain), { rank: "domain", averages: [0, 0] }));
            root.children.push(domains.get(domain)!);
        }
        return domains.get(domain)!;
    }
}

function addUp(node: OrganismNode) {
    node.children.forEach(addUp);
    const inChildren = d3.sum(node.children, ({ count }) => count);
    node.count = Math.max(node.count, inChildren);
    node.selfCount = node.count - inChildren;
}

/** The taxa of a rank that are in a taxon, on all levels below it. */
export const membersAt = ({ children }: OrganismNode, rank: AmountRank): OrganismNode[] =>
    children.flatMap(child => [...child.extra.rank === rank ? [child] : [], ...membersAt(child, rank)]);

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
