import { describe, expect, it } from "vitest";
import { changesInside, findNode, membersAt, onlyRanks, organismTree, TREE_RANKS, withUnnamed } from "./OrganismTree";
import type { PictureNode } from "./OrganismTree";
import type { AmountRank } from "@/logic/processors/taxonomic/RankAmounts";

const BACTERIA = 2, PHYLUM = 10, ORDER = 30, FAMILY = 40, SPECIES = 60, OTHER = 61, LOOSE = 62;
/** The higher taxa of every taxon. The order has no class. */
const LINEAGES: Record<number, Partial<Record<string, number>>> = {
    [PHYLUM]: { domain: BACTERIA }, [ORDER]: { domain: BACTERIA, phylum: PHYLUM },
    [FAMILY]: { domain: BACTERIA, phylum: PHYLUM, order: ORDER },
    [SPECIES]: { domain: BACTERIA, phylum: PHYLUM, order: ORDER, family: FAMILY },
    [OTHER]: { domain: BACTERIA, phylum: PHYLUM, order: ORDER, family: FAMILY }
};
const part = (id: number, first: number, second: number) => ({ id, averages: [first, second] as [number, number], first: [], second: [] });
const treeOf = (parts: Partial<Record<AmountRank, ReturnType<typeof part>[]>>) => organismTree(
    rank => ({
        parts: parts[rank] ?? [],
        changes: rank === "family"
            ? [{ key: FAMILY, change: 1, share: 0.6, isConfirmed: true, isClear: true, pValue: 0.01, correctedPValue: 0.02 }]
            : undefined
    }),
    (id, rank) => LINEAGES[id]?.[rank] ?? 0,
    id => `Taxon ${id}`
);
/** The names with their counts, one line for each taxon. */
const lines = (node: PictureNode, depth = 0): string[] => [
    `${"  ".repeat(depth)}${node.extra.rank} ${node.name}: ${node.count.toFixed(2)}, own ${node.selfCount.toFixed(2)}`,
    ...node.children.flatMap(child => lines(child, depth + 1))
];

const tree = () => treeOf({
    domain: [part(BACTERIA, 0.9, 0.7)], phylum: [part(PHYLUM, 0.8, 0.6)], order: [part(ORDER, 0.6, 0.6)], family: [part(FAMILY, 0.4, 0.6)],
    species: [part(SPECIES, 0.1, 0.3), part(OTHER, 0.1, 0.1), part(LOOSE, 0.1, 0.1)]
});

describe("organismTree", () => {
    it("puts every taxon below the lowest higher rank that is known", () => {
        expect(lines(tree())).toEqual([
            "root All organisms: 1.00, own 0.10",
            // A part of the domain has no known phylum
            "  domain Taxon 2: 0.80, own 0.10",
            "    phylum Taxon 10: 0.70, own 0.10",
            // The class is not known
            "      order Taxon 30: 0.60, own 0.10",
            "        family Taxon 40: 0.50, own 0.20",
            "          species Taxon 60: 0.20, own 0.20",
            "          species Taxon 61: 0.10, own 0.10",
            // Nothing is known above this species
            "  species Taxon 62: 0.10, own 0.10"
        ]);
    });

    it("keeps the shares of the groups and the tests", () => {
        const root = tree();
        expect(findNode(root, FAMILY)!.extra).toMatchObject({ averages: [0.4, 0.6], change: { isClear: true } });
        expect(findNode(root, SPECIES)!.extra.change).toBeUndefined();
    });

    it("makes a taxon at least as large as what is in it", () => {
        const root = treeOf({ family: [part(FAMILY, 0.1, 0.1)], species: [part(SPECIES, 0.2, 0.2)] });
        expect(findNode(root, FAMILY)).toMatchObject({ count: 0.2, selfCount: 0 });
    });
});

describe("withUnnamed", () => {
    it("gives what has no known name a place next to the children of a taxon", () => {
        expect(lines(withUnnamed(tree()))).toEqual([
            "root All organisms: 1.00, own 0.10",
            "  domain Taxon 2: 0.80, own 0.10",
            "    phylum Taxon 10: 0.70, own 0.10",
            "      order Taxon 30: 0.60, own 0.10",
            "        family Taxon 40: 0.50, own 0.20",
            "          species Taxon 60: 0.20, own 0.20",
            "          species Taxon 61: 0.10, own 0.10",
            "          species No known name: 0.20, own 0.20",
            "        family No known name: 0.10, own 0.10",
            "      order No known name: 0.10, own 0.10",
            "    phylum No known name: 0.10, own 0.10",
            "  species Taxon 62: 0.10, own 0.10",
            "  domain No known name: 0.10, own 0.10"
        ]);
    });

    it("leaves out less than a hundredth of the taxon", () => {
        const familyOf = (share: number) => withUnnamed(findNode(
            treeOf({ family: [part(FAMILY, 0.5, 0.5)], species: [part(SPECIES, share, share)] }), FAMILY
        )!);

        expect(familyOf(0.496).children.map(({ name }) => name)).toEqual(["Taxon 60"]);
        expect(familyOf(0.494).children).toHaveLength(2);
    });
});

describe("membersAt", () => {
    it("finds the taxa on all levels", () => {
        expect(TREE_RANKS.map(rank => membersAt(tree(), rank).map(({ id }) => id)))
            .toEqual([[BACTERIA], [PHYLUM], [], [ORDER], [FAMILY], [], [SPECIES, OTHER, LOOSE]]);
    });
});

describe("findNode", () => {
    it("finds nothing for an id that is not in the tree", () => {
        expect(findNode(tree(), 999)).toBeUndefined();
        expect(findNode(tree(), LOOSE)!.name).toBe("Taxon 62");
    });
});

describe("onlyRanks", () => {
    it("moves what is in a taxon of another rank to the one above it", () => {
        expect(lines(onlyRanks(tree(), ["domain", "species"]))).toEqual([
            "root All organisms: 1.00, own 0.10",
            // Its own part, and those of the phylum, the order and the family
            "  domain Taxon 2: 0.80, own 0.50",
            "    species Taxon 60: 0.20, own 0.20",
            "    species Taxon 61: 0.10, own 0.10",
            "  species Taxon 62: 0.10, own 0.10"
        ]);
    });
});

describe("changesInside", () => {
    it("finds the clear changes on all levels below a taxon, and not its own", () => {
        const root = tree();
        expect(changesInside(root)).toEqual({ more: true, less: false });
        expect(changesInside(findNode(root, ORDER)!)).toEqual({ more: true, less: false });
        expect(changesInside(findNode(root, FAMILY)!)).toEqual({ more: false, less: false });

        findNode(root, OTHER)!.extra.change = { change: -1, isClear: true };
        findNode(root, LOOSE)!.extra.change = { change: 2, isClear: false };
        expect(changesInside(root)).toEqual({ more: true, less: true });
        expect(changesInside(findNode(root, FAMILY)!)).toEqual({ more: false, less: true });
    });
});
