import { describe, expect, it } from "vitest";
import type { PathwayNode } from "@/logic/communicators/PathwayPilotCommunicator";
import { stepsOf } from "../../../../tests/unit/fakePathwayPilot";
import { enzymesWithoutPlace, pathwayGraph } from "./PathwayGraph";

const node = (place: Partial<PathwayNode>, info: Partial<PathwayNode["info"]>): PathwayNode =>
    ({ ...place, info: { ecNumbers: [], compounds: [], ...info } });

describe("pathwayGraph", () => {
    it("gives every step its enzymes, its direction and its place on the map", () => {
        const { substances, steps } = pathwayGraph({
            nodes: [
                node({ x: 20, y: 40 }, { compounds: [{ id: "C1", name: "Sugar" }, { id: "C2", name: "Other name" }] }),
                node({ x1: 0, y1: 100, x2: 80, y2: 120 }, { ecNumbers: [{ id: "9.9.9.1" }, { id: "9.9.-.-" }] }),
                node({ x: 20, y: 200 }, { compounds: [] }),
                node({ points: "0,0,40,0,80,60" }, {}),
                node({ x: 1, y: 1 }, { compounds: [{ id: "C3", name: "Not in a step" }] })
            ],
            steps: [
                { nodes: [1], substrates: [0], products: [2], direction: "forward" },
                { nodes: [3], substrates: [2], products: [0], direction: "unknown" }
            ]
        });

        expect([...substances.values()])
            .toEqual([{ id: 0, name: "Sugar", x: 10, y: 20 }, { id: 2, name: "", x: 10, y: 100 }]);
        expect(steps).toEqual([
            { enzymes: ["9.9.9.1"], substrates: [0], products: [2], isReversible: false, x: 20, y: 55 },
            { enzymes: [], substrates: [2], products: [0], isReversible: true, x: 20, y: 10 }
        ]);
    });
});

describe("enzymesWithoutPlace", () => {
    const graph = pathwayGraph(stepsOf("Sugar 9.9.9.1,9.9.9.2 -> Starch"));

    it("gives the largest one first, without those that are not seen", () => {
        const amounts = new Map([["9.9.9.1", 80], ["8.8.8.1", 1], ["8.8.8.2", 3], ["8.8.8.3", 0]]);
        expect(enzymesWithoutPlace(graph, amounts)).toEqual({ missing: ["8.8.8.2", "8.8.8.1"], isEnough: true });
    });

    it("says when the drawing would miss more than a third of the protein", () => {
        const isEnough = (without: number) =>
            enzymesWithoutPlace(graph, new Map([["9.9.9.1", 10], ["9.9.9.2", 10], ["8.8.8.1", without]])).isEnough;
        expect(isEnough(9.9)).toBe(true);
        expect(isEnough(10.1)).toBe(false);
        expect(enzymesWithoutPlace(graph, new Map())).toEqual({ missing: [], isEnough: true });
    });
});
