import { describe, expect, it } from "vitest";
import { branchColors } from "@/logic/utils/BranchColors";

const COLORS = ["#1", "#2", "#3"];

describe("branchColors", () => {
    it("colours an NCBI tree by the ids of the children of the root, most counts first", () => {
        const root = {
            id: 1, name: "Organism", count: 30, selfCount: 0,
            children: [
                { id: 2759, name: "Eukaryota", count: 10, selfCount: 0 },
                { id: 2, name: "Bacteria", count: 20, selfCount: 0 }
            ]
        };
        const color = branchColors(root, COLORS);

        expect(color({ id: 2, name: "Bacteria" })).toBe("#1");
        expect(color({ id: 2759, name: "Eukaryota" })).toBe("#2");
    });

    it("colours an EC tree, whose data has no ids, by the names of the children", () => {
        const root = {
            name: "-.-.-.-", count: 22, selfCount: 0,
            children: [
                { name: "EC:1", count: 19, selfCount: 0, children: [{ name: "EC:1.1", count: 19, selfCount: 0 }] },
                { name: "EC:3", count: 3, selfCount: 0 }
            ]
        };
        const color = branchColors(root, COLORS);

        // The tree gives the nodes ids of its own
        expect(color({ id: 101, name: "EC:1" })).toBe("#1");
        expect(color({ id: 102, name: "EC:3" })).toBe("#2");
    });

    it("gives a node that is not found the next colour that no branch has, not grey", () => {
        const root = { name: "root", count: 2, selfCount: 0, children: [{ name: "A", count: 2, selfCount: 0 }] };
        const color = branchColors(root, COLORS);

        expect(color({ id: 7, name: "B" })).toBe("#2");
        expect(color({ id: 8, name: "C" })).toBe("#3");
        expect(color({ id: 9, name: "D" })).toBe("#1");
        // The tree asks again each time the node becomes the root
        expect(color({ id: 7, name: "B" })).toBe("#2");
    });
});
