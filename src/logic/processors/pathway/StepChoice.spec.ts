import * as d3 from "d3";
import { describe, expect, it } from "vitest";
import { stepsOf } from "../../../../tests/unit/fakePathwayPilot";
import { pathwayGraph } from "./PathwayGraph";
import type { PathwayGraph } from "./PathwayGraph";
import { connectedParts, connectingSteps, seenSteps, stepsByImportance, withBestPlaces } from "./StepChoice";
import type { EnzymeAmount, StepBox } from "./StepChoice";

const amountsOf = (amounts: Record<string, number>, ...clear: string[]) => new Map<string, EnzymeAmount>(
    Object.entries(amounts).map(([enzyme, amount]) => [enzyme, { amount, isClear: clear.includes(enzyme) }])
);
const perEnzyme = (graph: PathwayGraph, amounts: Map<string, EnzymeAmount>) =>
    d3.group(seenSteps(graph, amounts), ({ enzyme }) => enzyme);
const named = (steps: StepBox[]) => steps.map(({ enzyme, index }) => `${enzyme} at ${index}`);

describe("stepsByImportance", () => {
    it("starts with what changes clearly, and then prefers what touches it", () => {
        const graph = pathwayGraph(stepsOf("A 1.1.1.1 -> B", "B 1.1.1.2 -> C", "D 1.1.1.3 -> E", "F 1.1.1.4 -> G"));
        const order = (touching: number) => named(stepsByImportance(perEnzyme(graph, amountsOf(
            { "1.1.1.1": 1, "1.1.1.2": touching, "1.1.1.3": 30, "1.1.1.4": 0 }, "1.1.1.1"
        ))));

        expect(order(11)).toEqual(["1.1.1.1 at 0", "1.1.1.2 at 1", "1.1.1.3 at 2"]);
        expect(order(9)).toEqual(["1.1.1.1 at 0", "1.1.1.3 at 2", "1.1.1.2 at 1"]);
    });

    it("takes for an enzyme with several steps the one that touches most", () => {
        const graph = pathwayGraph(stepsOf("X 1.1.1.2 -> Y", "A 1.1.1.1 -> B", "B 1.1.1.2 -> C"));
        expect(named(stepsByImportance(perEnzyme(graph, amountsOf({ "1.1.1.1": 1, "1.1.1.2": 5 })))))
            .toEqual(["1.1.1.2 at 2", "1.1.1.1 at 1"]);
    });
});

describe("withBestPlaces", () => {
    it("moves an enzyme to where more of the others are", () => {
        const graph = pathwayGraph(stepsOf("X 1.1.1.2 -> Y", "A 1.1.1.1 -> B", "B 1.1.1.2 -> C"));
        const own = perEnzyme(graph, amountsOf({ "1.1.1.1": 1, "1.1.1.2": 5 }));
        const [elsewhere] = own.get("1.1.1.2")!, [first] = own.get("1.1.1.1")!;

        expect(named(withBestPlaces([elsewhere, first], own))).toEqual(["1.1.1.2 at 2", "1.1.1.1 at 1"]);
        expect(named(withBestPlaces([elsewhere], own))).toEqual(["1.1.1.2 at 0"]);
    });
});

describe("connectingSteps", () => {
    const connections = (...lines: string[]) => {
        const graph = pathwayGraph(stepsOf("A 1.1.1.1 -> B", ...lines, "C 1.1.1.2 -> D"));
        const amounts = amountsOf({ "1.1.1.1": 1, "1.1.1.2": 5 });
        const drawn = seenSteps(graph, amounts);
        const added = connectingSteps(graph, amounts, drawn);
        return { added, parts: [connectedParts(drawn).length, connectedParts([...drawn, ...added]).length] };
    };

    it("finds the step between two parts, with only the substances that are drawn", () => {
        const { added, parts } = connections("B 7.7.7.7 -> E", "B + F 8.8.8.8 -> C + G", "A 9.9.9.9 -> D");
        expect(added).toHaveLength(1);
        expect(added[0]).toMatchObject({ enzyme: "8.8.8.8", isSeen: false, substrates: [2], products: [7] });
        expect(parts).toEqual([2, 1]);
    });

    it("prefers a step that could have been seen", () => {
        expect(connections("B 8.8.8.- -> C", "B 9.9.9.9 -> C").added.map(({ enzyme }) => enzyme)).toEqual(["9.9.9.9"]);
        expect(connections("B 8.8.8.- -> C").added.map(({ enzyme }) => enzyme)).toEqual([undefined]);
    });

    it("also knows the other enzymes that can do it", () => {
        expect(connections("B 8.8.8.8,9.9.9.9 -> C").added[0]).toMatchObject({ enzyme: "8.8.8.8", others: ["9.9.9.9"] });
    });

    it("adds no more than four", () => {
        const graph = pathwayGraph(stepsOf(...d3.range(7).flatMap(i => [
            `A${i} 1.1.1.${i} -> B${i}`, ...i > 0 ? [`B${i - 1} 2.2.2.${i} -> A${i}`] : []
        ])));
        const amounts = amountsOf(Object.fromEntries(d3.range(7).map(i => [`1.1.1.${i}`, 1])));
        expect(connectingSteps(graph, amounts, seenSteps(graph, amounts))).toHaveLength(4);
    });
});
