import * as d3 from "d3";
import { describe, expect, it } from "vitest";
import { stepsOf } from "../../../../tests/unit/fakePathwayPilot";
import { drawPathway } from "./PathwayDrawing";
import type { PathwayDrawing } from "./PathwayDrawing";
import { nameLines } from "./PartLayout";
import { pathwayGraph } from "./PathwayGraph";

/** Draws steps of which every enzyme is seen, apart from those that start with 0. */
function draw(lines: string[], { width = 740, height = 1000, all = false, isFilled = false } = {}) {
    const graph = pathwayGraph(stepsOf(...lines));
    const amounts = new Map(graph.steps.flatMap(({ enzymes }) => enzymes).filter(enzyme => !enzyme.startsWith("0"))
        .map((enzyme, i) => [enzyme, { amount: 100 - i, isClear: false }]));
    return drawPathway(graph, amounts, { width, height, isFilled }, all)!;
}
/** The places of the boxes and the substances, by enzyme and name. */
const placesOf = ({ steps, substances }: PathwayDrawing) => new Map([
    ...steps.map(({ step, ...place }) => [step.enzyme ?? "", place] as const),
    ...substances.map(({ name, ...place }) => [name, place] as const)
]);
/** Where the arrows of a drawing start and end, and at which of these ends there is a head. */
const arrowsOf = ({ arrows }: PathwayDrawing) => arrows.map(({ line, heads }) => {
    const [startX, startY] = /^M(\S+) ([\d.]+)/.exec(line)!.slice(1);
    const y = Number(/V([\d.]+)$|([\d.]+)$/.exec(line)![0].replace("V", ""));
    return { startX: Number(startX), startY: Number(startY), y, atStart: heads.includes("l-4 8"), atEnd: heads.includes("l-4 -8") };
});

const BRANCHED = [
    "A 1.1.1.1 -> B", "B 1.1.1.2 <-> C", "B 1.1.1.3 -> D + E", "C + D 1.1.1.4 -> F", "F 1.1.1.5 <-> G", "G 1.1.1.6 -> B",
    "E 1.1.1.7 -> H", "H 1.1.1.8 <-> A", "X 1.1.1.9 -> Y", "A long name for a substance 1.1.1.10 -> D"
];

describe("drawPathway", () => {
    it("draws a chain from top to bottom", () => {
        const drawing = draw(["Sugar 1.1.1.1 -> Syrup", "Syrup 1.1.1.2 <-> Starch"]);
        const places = placesOf(drawing);

        const order = ["Sugar", "1.1.1.1", "Syrup", "1.1.1.2", "Starch"].map(name => places.get(name)!);
        d3.pairs(order).forEach(([above, below]) => expect(below.y).toBe(above.y + above.height + 26));
        const middles = order.map(({ x, width }) => x + width / 2);
        middles.forEach(middle => expect(middle).toBeCloseTo(middles[0], 5));
        expect(drawing).toMatchObject({ width: 184, height: 3 * 30 + 2 * 96 + 4 * 26, shown: 2, seen: 2 });
    });

    it("draws a substance without a name as a dot, as close to its steps as the others", () => {
        const { steps, substances } = draw(["Sugar 1.1.1.1 -> ?1", "?1 1.1.1.2 -> Starch"]);
        const [, dot] = substances;
        const [first, second] = steps;

        expect(dot).toMatchObject({ name: "", lines: [], width: 12, height: 12 });
        expect(dot.y).toBe(first.y + first.height + 26);
        expect(second.y).toBe(dot.y + dot.height + 26);
        expect(dot.x + dot.width / 2).toBeCloseTo(first.x + first.width / 2, 5);

        const { substances: [, wide] } = draw(["Sugar 1.1.1.1 -> ?1", "?1 1.1.1.2 -> Starch"], { isFilled: true });
        expect(wide).toMatchObject({ width: 12, height: 12 });
    });

    it("has a head where a step makes something, and one into the box when it runs upwards", () => {
        const heads = arrowsOf(draw(["Sugar 1.1.1.1 -> Syrup", "Syrup 1.1.1.2 <-> Starch"]))
            .map(({ atStart, atEnd }) => [atStart, atEnd]);
        expect(heads).toEqual([[false, false], [false, true], [true, false], [false, true]]);
    });

    it("draws everything once, without anything on top of each other", () => {
        const drawing = draw(BRANCHED, { all: true });

        expect(drawing.steps.map(({ step }) => step.enzyme).sort()).toEqual(d3.range(1, 11).map(i => `1.1.1.${i}`).sort());
        expect(drawing.substances.map(({ name }) => name).sort())
            .toEqual(["A", "A long name for a substance", "B", "C", "D", "E", "F", "G", "H", "X", "Y"]);
        d3.cross([...placesOf(drawing)], [...placesOf(drawing)]).filter(([[a], [b]]) => a < b).forEach(([[a, one], [b, two]]) => {
            const isApart = one.x + one.width < two.x || two.x + two.width < one.x
                || one.y + one.height < two.y || two.y + two.height < one.y;
            expect(isApart, `${a} and ${b}`).toBe(true);
        });
        placesOf(drawing).forEach(({ x, y, width, height }) => {
            expect(Math.min(x, y)).toBeGreaterThanOrEqual(-1e-6);
            expect(x + width).toBeLessThanOrEqual(drawing.width + 1e-6);
            expect(y + height).toBeLessThanOrEqual(drawing.height + 1e-6);
        });
    });

    it("connects every step with its substances, also in a circle", () => {
        const drawing = draw(BRANCHED, { all: true });
        const sides = [...placesOf(drawing).values()].flatMap(({ y, height }) => [y, y + height]);

        // Every step has two arrows, and two of them have one more
        expect(drawing.arrows).toHaveLength(22);
        arrowsOf(drawing).forEach(({ startY, y }) => {
            expect(y).toBeGreaterThan(startY);
            [startY, y].forEach(end => expect(d3.min(sides, side => Math.abs(side - end))).toBeLessThan(0.1));
        });
    });

    it("has a head into the box where a substance is needed again higher up", () => {
        const drawing = draw(["A + C 1.1.1.1 -> B", "B 1.1.1.2 -> C"]);
        const places = placesOf(drawing);
        const upwards = arrowsOf(drawing).filter(({ atStart }) => atStart);

        expect(upwards).toHaveLength(1);
        expect(upwards[0].startY).toBe(places.get("1.1.1.1")!.y + 96);
        expect(upwards[0].y).toBe(places.get("C")!.y);
    });

    it("turns the steps that go both ways, so that the arrows run downwards", () => {
        const heights = (names: string[], ...lines: string[]) => {
            const places = placesOf(draw(lines));
            return names.map(name => places.get(name)!.y);
        };
        const isSorted = (values: number[]) => d3.pairs(values).every(([a, b]) => a < b);

        // As on the map
        expect(isSorted(heights(["B", "A"], "X 1.1.1.1 -> B", "A 1.1.1.2 <-> B"))).toBe(true);
        // One of the steps above the substance that they share, and one below it
        const [shared, first, second] = heights(["S", "A", "B"], "S 1.1.1.1 <-> A", "S 1.1.1.2 <-> B");
        expect((first - shared) * (second - shared)).toBeLessThan(0);
        // Without a circle
        expect(isSorted(heights(["A", "B", "C"], "C 1.1.1.1 <-> A", "A 1.1.1.2 -> B", "B 1.1.1.3 -> C"))).toBe(true);
    });

    it("keeps the arrows short and without crossings", () => {
        const late = placesOf(draw(["A 1.1.1.1 -> B", "B 1.1.1.2 -> C", "C + D 1.1.1.3 -> E"]));
        expect(late.get("D")!.y).toBe(late.get("C")!.y);

        const crossed = placesOf(draw(["A 1.1.1.1 -> B", "A 1.1.1.2 -> C", "C 1.1.1.3 -> D", "B 1.1.1.4 -> E"]));
        const isLeft = (a: string, b: string) => crossed.get(a)!.x < crossed.get(b)!.x;
        expect(isLeft("1.1.1.4", "1.1.1.3")).toBe(isLeft("B", "C"));
        expect(isLeft("E", "D")).toBe(isLeft("B", "C"));
    });

    it("leaves out what does not fit, unless all steps are asked for", () => {
        const main = draw(BRANCHED, { width: 420, height: 600 });
        expect(main.width).toBeLessThanOrEqual(420);
        expect(main.height).toBeLessThanOrEqual(600);
        expect(main.shown).toBeLessThan(10);
        expect(main.shown).toBeGreaterThan(1);
        expect(main.seen).toBe(10);
        expect(main.steps.some(({ step }) => step.enzyme === "1.1.1.1")).toBe(true);

        expect(draw(BRANCHED, { width: 420, height: 600, all: true }).shown).toBe(10);
        // The most important step is always there
        expect(draw(BRANCHED, { width: 100, height: 100 }).shown).toBe(1);
    });

    it("has no more than fourteen main steps", () => {
        const many = d3.range(20).map(i => `A${i} 1.1.1.${i} -> B${i}`);
        expect(draw(many, { width: 5000 })).toMatchObject({ shown: 14, seen: 20 });
        expect(draw(many, { width: 5000, all: true }).shown).toBe(20);
    });

    it("puts parts that are not connected next to each other, or below each other when there is no room", () => {
        const parts = ["A 1.1.1.1 -> B", "C 1.1.1.2 -> D"];
        const [wide, narrow] = [420, 300].map(width => placesOf(draw(parts, { width })));

        expect(wide.get("1.1.1.2")!.x).toBe(184 + 40);
        expect(wide.get("1.1.1.2")!.y).toBe(wide.get("1.1.1.1")!.y);
        expect(narrow.get("1.1.1.2")!.x).toBe(0);
        expect(narrow.get("1.1.1.2")!.y).toBe(narrow.get("1.1.1.1")!.y + 96 + 26 + 30 + 40 + 30 + 26);
    });

    it("connects two parts with a step that was not seen, when there is room", () => {
        const lines = ["A 1.1.1.1 -> B", "B 0.0.0.1 -> C", "C 1.1.1.2 -> D"];
        const drawing = draw(lines);
        expect(drawing.steps.map(({ step }) => [step.enzyme, step.isSeen]))
            .toEqual(expect.arrayContaining([["0.0.0.1", false]]));
        expect(drawing.arrows.filter(({ isSeen }) => !isSeen)).toHaveLength(2);
        expect(drawing).toMatchObject({ shown: 2, seen: 2 });

        expect(draw(lines, { height: 300 }).steps).toHaveLength(2);
        expect(draw(lines, { height: 300, all: true }).steps).toHaveLength(3);
    });

    it("makes a filled drawing as wide as its place, but the boxes not much wider", () => {
        const parts = ["A 1.1.1.1 -> B", "C 1.1.1.2 -> D", "E 1.1.1.3 -> F"];
        const [narrow, filled] = [false, true].map(isFilled => draw(parts, { isFilled }));

        expect(narrow.width).toBeLessThan(700);
        expect(filled.width).toBeCloseTo(740, 5);
        expect(filled.height).toBe(narrow.height);
        placesOf(filled).forEach(({ x, width }, name) => {
            const place = placesOf(narrow).get(name)!;
            expect((x + width / 2) / filled.width).toBeCloseTo((place.x + place.width / 2) / narrow.width, 5);
        });
        // The arrows still start and end at the middle of a box
        const middles = filled.steps.map(({ x, width }) => x + width / 2);
        arrowsOf(filled).forEach(({ startX }) =>
            expect(Math.min(...middles.map(middle => Math.abs(middle - startX)))).toBeLessThan(1));
        expect(draw(parts.slice(0, 1), { isFilled: true }).width).toBe(1.5 * 184);
    });

    it("draws nothing when nothing is seen", () => {
        expect(draw(["A 0.0.0.1 -> B"])).toBeUndefined();
    });
});

describe("nameLines", () => {
    it.each([
        ["D-Glucose", ["D-Glucose"]],
        ["A substance with a longer name", ["A substance with", "a longer name"]],
        ["Alphabeta acid-deltaepsilon", ["Alphabeta", "acid-deltaepsilon"]],
        ["N-Acetyl-D-glucosamine-6-phosphate", ["N-Acetyl-D-", "glucosamine-6-phosphate"]],
        ["Averylongnamewithoutanybreaksinit", ["Averylongnamewithoutanyb", "reaksinit"]],
        ["A name that goes on and on, and does not even stop here", ["A name that goes on and", "on, and does not even s…"]]
    ])("breaks %s", (name, lines) => {
        expect(nameLines(name, 24)).toEqual(lines);
    });
});
