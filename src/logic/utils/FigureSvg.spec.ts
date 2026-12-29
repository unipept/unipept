// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { figureSvg, NOT_IN_FIGURE, readColor } from "./FigureSvg";

/** There is no layout, so each element has the box in its data-box attribute: left, top, width and height. */
const boxOf = (element: Element) => {
    const [x, y, width, height] = (element.getAttribute("data-box") ?? "0 0 0 0").split(" ").map(Number);
    return new DOMRect(x, y, width, height);
};
/** A letter is 10 wide, and a line has room for ten of them. */
const layOut = () => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
        return boxOf(this);
    });
    vi.spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
        const box = boxOf(this.startContainer.parentElement!);
        const line = Math.floor(this.startOffset / 10);
        return [new DOMRect(box.x + 10 * (this.startOffset % 10), box.y + 20 * line, 10, 20)] as unknown as DOMRectList;
    });
};
const figureOf = (html: string) => {
    document.body.innerHTML = `<div data-box="100 50 300 80">${html}</div>`;
    return document.body.firstElementChild as HTMLElement;
};
const attributes = (element: Element, ...names: string[]) => names.map(name => element.getAttribute(name));

afterEach(() => {
    vi.restoreAllMocks();
});

describe("readColor", () => {
    it.each([
        ["rgb(207, 116, 32)", { hex: "#cf7420", opacity: 1 }],
        ["rgba(0, 0, 0, 0.5)", { hex: "#000000", opacity: 0.5 }],
        ["color(srgb 1 0.5 0)", { hex: "#ff8000", opacity: 1 }],
        ["color(srgb 1 0 0 / 0.25)", { hex: "#ff0000", opacity: 0.25 }],
        ["rgba(0, 0, 0, 0)", undefined],
        ["none", undefined]
    ])("reads %s", (css, color) => {
        expect(readColor(css)).toEqual(color);
    });
});

describe("figureSvg", () => {
    it("makes the image as large as all that is in the figure", () => {
        layOut();
        const svg = figureSvg(figureOf(`<div data-box="100 60 500 90"></div>`));

        expect(attributes(svg, "viewBox", "width", "height")).toEqual(["0 0 500 100", "500", "100"]);
        expect(attributes(svg.querySelector("rect")!, "fill", "width", "height")).toEqual(["#ffffff", "500", "100"]);
    });

    it("draws a background and a border", () => {
        layOut();
        const svg = figureSvg(figureOf(
            `<div data-box="110 60 40 20" style="background-color: rgb(255, 0, 0); border: 2px solid rgb(0, 0, 255); border-radius: 6px"></div>`
        ));

        const [, background, border] = svg.querySelectorAll("rect");
        expect(attributes(background, "x", "y", "width", "height", "rx", "fill")).toEqual(["10", "10", "40", "20", "6", "#ff0000"]);
        // The line of a border is in the middle of its width
        expect(attributes(border, "x", "y", "width", "height", "rx", "stroke", "stroke-width"))
            .toEqual(["11", "11", "38", "18", "5", "#0000ff", "2"]);
    });

    it("keeps a text as text, one for each line, with its width on the page", () => {
        layOut();
        const svg = figureSvg(figureOf(`<p data-box="110 60 100 40" style="color: rgb(1, 2, 3); font-style: italic">Escherich coli</p>`));

        const lines = [...svg.querySelectorAll("text")];
        expect(lines.map(line => line.textContent)).toEqual(["Escherich", "coli"]);
        expect(lines.map(line => attributes(line, "x", "textLength", "fill", "font-style")))
            .toEqual([["10", "90", "#010203", "italic"], ["10", "40", "#010203", "italic"]]);
        expect(Number(lines[1].getAttribute("y")) - Number(lines[0].getAttribute("y"))).toBeCloseTo(20);
    });

    it("turns an upright text, which is read from the bottom to the top", () => {
        layOut();
        // The first letter is at the bottom, and a line is 20 wide
        vi.spyOn(Range.prototype, "getClientRects").mockImplementation(function (this: Range) {
            return [new DOMRect(130, 100 - 10 * this.startOffset, 20, 10)] as unknown as DOMRectList;
        });
        const svg = figureSvg(figureOf(
            `<p data-box="130 70 20 40" style="color: rgb(0, 0, 0); writing-mode: vertical-rl">coli</p>`));

        const lines = [...svg.querySelectorAll("text")];
        expect(lines.map(line => line.textContent)).toEqual(["coli"]);
        // It starts 60 below the top of the figure and is 40 long
        expect(attributes(lines[0], "transform", "x", "textLength")).toEqual(["rotate(-90)", "-60", "40"]);
        expect(Number(lines[0].getAttribute("y"))).toBeCloseTo(30 + 0.79 * 20);
    });

    it("leaves out what is marked, what is hidden, and what is only for a screen reader", () => {
        layOut();
        const svg = figureSvg(figureOf(`
            <button ${NOT_IN_FIGURE} data-box="0 0 20 20" style="color: rgb(0, 0, 0)">Open</button>
            <p style="display: none; color: rgb(0, 0, 0)" data-box="0 0 20 20">Hidden</p>
            <p style="position: absolute; color: rgb(0, 0, 0)" data-box="0 0 1 1">Spoken</p>
            <p style="visibility: hidden; color: rgb(0, 0, 0)" data-box="0 0 20 20">Out of sight</p>
            <p data-box="110 60 100 20" style="color: rgb(0, 0, 0)">Seen</p>
            <svg data-box="0 0 20 20"><text style="visibility: hidden">Hidden label</text></svg>
        `));

        const lines = [...svg.querySelectorAll("text")].filter(line => line.getAttribute("visibility") !== "hidden");
        expect(lines.map(line => line.textContent)).toEqual(["Seen"]);
    });

    it("copies a drawing with its place and without the classes of the page", () => {
        layOut();
        const svg = figureSvg(figureOf(`
            <svg class="mark" viewBox="0 0 12 11" data-box="110 60 24 22"><path class="mark__shape" style="fill: rgb(207, 116, 32)" d="M0 0h1"/></svg>
            <svg style="width: 200px; height: 100px" data-box="110 60 100 50"></svg>
        `));

        const [mark, scaled] = svg.querySelectorAll("svg");
        expect(attributes(mark, "x", "y", "width", "height", "viewBox", "class")).toEqual(["10", "10", "24", "22", "0 0 12 11", null]);
        expect(attributes(mark.querySelector("path")!, "fill", "class", "style")).toEqual(["#cf7420", null, null]);
        expect(scaled.getAttribute("viewBox")).toBe("0 0 200 100");
    });

    it("leaves the page as it was, also when it fails", () => {
        layOut();
        const figure = figureOf(`<div class="wide" data-box="0 0 10 10"></div>`);
        const wide = figure.querySelector(".wide")!;
        wide.scrollTo(40, 30);
        let scrolled: number[] | undefined;
        vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(() => {
            scrolled = [wide.scrollLeft, wide.scrollTop];
            throw new Error("No layout");
        });

        expect(() => figureSvg(figure)).toThrow("No layout");

        expect(scrolled).toEqual([0, 0]);
        expect([wide.scrollLeft, wide.scrollTop]).toEqual([40, 30]);
        expect(figure.className).toBe("");
    });
});
