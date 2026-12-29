import * as d3 from "d3";

/** The attribute of an element that is not part of the image, such as a button that opens details. */
export const NOT_IN_FIGURE = "data-not-in-figure";

/** The class of the figure while the image is made. With it, a part that shows a piece of itself can show the whole. */
const WHOLE = "is-whole-figure";

const SVG = "http://www.w3.org/2000/svg";

/** Where the baseline of a line of text is, as a part of its height. It is the same for all weights of Roboto. */
const BASELINE = 0.79;

/** What the style sheets of the page give an SVG that is part of the figure. */
const SVG_STYLES = [
    "fill", "fill-opacity", "stroke", "stroke-opacity", "stroke-width", "stroke-dasharray", "opacity", "font-family",
    "font-size", "font-style", "font-weight", "overflow", "visibility", "display"
];

type Attributes = Record<string, string | number>;

interface Color {
    hex: string;
    opacity: number;
}

/** A computed colour as a hex code, which every program can read. A mixed colour is computed as "color(srgb …)". */
export function readColor(css: string): Color | undefined {
    const mixed = /^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)$/.exec(css);
    const color = mixed
        ? d3.rgb(...mixed.slice(1, 4).map(part => 255 * Number(part)) as [number, number, number], Number(mixed[4] ?? 1))
        : d3.color(css);
    return color && color.opacity > 0 ? { hex: color.formatHex(), opacity: color.opacity } : undefined;
}

/**
 * The size and the place of what is drawn. It can be larger than the figure on the page, where a wide part scrolls.
 */
class Extent {
    left = 0;
    top = 0;
    right = 0;
    bottom = 0;

    public add(x: number, y: number, width: number, height: number) {
        this.left = Math.min(this.left, x);
        this.top = Math.min(this.top, y);
        this.right = Math.max(this.right, x + width);
        this.bottom = Math.max(this.bottom, y + height);
    }
}

class FigureWriter {
    private readonly origin: DOMRect;
    private readonly extent = new Extent();
    private readonly svg: SVGSVGElement;
    private clips = 0;

    constructor(private readonly figure: HTMLElement) {
        this.origin = figure.getBoundingClientRect();
        this.extent.add(0, 0, this.origin.width, 0);
        this.svg = document.createElementNS(SVG, "svg");
    }

    public write(): SVGSVGElement {
        const ground = this.append(this.svg, "rect", { fill: "#ffffff" });
        this.draw(this.figure, this.svg, false);

        const { left, top, right, bottom } = this.extent;
        const place = { x: Math.floor(left), y: Math.floor(top) };
        const size = { width: Math.ceil(right) - place.x, height: Math.ceil(bottom) - place.y };
        setAttributes(ground, { ...place, ...size });
        setAttributes(this.svg, { ...size, viewBox: [place.x, place.y, size.width, size.height].join(" ") });
        return this.svg;
    }

    private append(parent: Element, name: string, attributes: Attributes): Element {
        const element = parent.appendChild(document.createElementNS(SVG, name));
        setAttributes(element, attributes);
        return element;
    }

    /** Draws an element with all that is in it. What is clipped does not make the image larger. */
    private draw(element: Element, parent: Element, isClipped: boolean) {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        const isForScreenReader = style.position === "absolute" && box.width <= 1 && box.height <= 1;
        if (element.hasAttribute(NOT_IN_FIGURE) || style.display === "none" || isForScreenReader) {
            return;
        }
        const x = box.left - this.origin.left, y = box.top - this.origin.top;
        if (!isClipped) {
            this.extent.add(x, y, box.width, box.height);
        }
        if (element instanceof SVGSVGElement) {
            this.copy(element, parent, { x, y, width: box.width, height: box.height });
            return;
        }
        if (element instanceof HTMLImageElement) {
            this.append(parent, "image", { href: element.src, x, y, width: box.width, height: box.height });
            return;
        }

        const opacity = Number(style.opacity || 1);
        let group = opacity < 1 ? this.append(parent, "g", { opacity }) : parent;
        const corner = parseFloat(style.borderTopLeftRadius) || 0;
        const radius = Math.min(
            style.borderTopLeftRadius.endsWith("%") ? corner / 100 * box.height : corner, box.width / 2, box.height / 2
        );
        const isVisible = style.visibility !== "hidden";
        if (isVisible) {
            this.drawBox(style, group, { x, y, width: box.width, height: box.height, radius });
        }

        const clips = style.overflowX === "hidden" && (radius > 0
            || element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1);
        if (clips) {
            const id = `clip-${this.clips++}`;
            const clip = this.append(group, "clipPath", { id });
            this.append(clip, "rect", { x, y, width: box.width, height: box.height, rx: radius });
            group = this.append(group, "g", { "clip-path": `url(#${id})` });
        }
        for (const child of element.childNodes) {
            if (child instanceof Element) {
                this.draw(child, group, isClipped || clips);
            } else if (child instanceof Text && isVisible) {
                this.drawText(child, style, group);
            }
        }
    }

    /** The background and the borders. */
    private drawBox(
        style: CSSStyleDeclaration, parent: Element,
        { x, y, width, height, radius }: { x: number, y: number, width: number, height: number, radius: number }
    ) {
        const background = readColor(style.backgroundColor);
        if (background && width > 0 && height > 0) {
            this.append(parent, "rect", {
                x, y, width, height, ...radius > 0 ? { rx: radius } : {}, ...paint("fill", background)
            });
        }
        const sides = (["Top", "Right", "Bottom", "Left"] as const).map(side => {
            const line = style[`border${side}Style`], color = readColor(style[`border${side}Color`]);
            const size = line === "none" || line === "hidden" ? 0 : parseFloat(style[`border${side}Width`]) || 0;
            return { size, line, color, key: `${size} ${line} ${color?.hex}` };
        });
        // The line of a border is in the middle of its width
        const [top, right, bottom, left] = sides.map(({ size }) => size / 2);
        const corner = Math.max(0, radius - top);
        const x0 = x + left, x1 = x + width - right, y0 = y + top, y1 = y + height - bottom;
        const arc = (toX: number, toY: number) => corner > 0 ? `A${corner} ${corner} 0 0 1 ${toX} ${toY}` : "";
        const paths = [
            `M${x0} ${y0 + corner}${arc(x0 + corner, y0)}H${x1 - corner}`,
            `M${x1 - corner} ${y0}${arc(x1, y0 + corner)}V${y1 - corner}`,
            `M${x1} ${y1 - corner}${arc(x1 - corner, y1)}H${x0 + corner}`,
            `M${x0 + corner} ${y1}${arc(x0, y1 - corner)}V${y0 + corner}`
        ];
        const styleOf = ({ size, line, color }: typeof sides[number]): Attributes => ({
            fill: "none", ...paint("stroke", color!), "stroke-width": size,
            ...line === "dashed" ? { "stroke-dasharray": `${3 * size} ${2 * size}` } : {},
            ...line === "dotted" ? { "stroke-dasharray": `${size} ${size}` } : {}
        });
        if (sides.every(({ key }) => key === sides[0].key)) {
            if (sides[0].size > 0 && sides[0].color) {
                this.append(parent, "rect", {
                    x: x0, y: y0, width: x1 - x0, height: y1 - y0, ...corner > 0 ? { rx: corner } : {}, ...styleOf(sides[0])
                });
            }
            return;
        }
        sides.forEach((side, i) => {
            if (side.size > 0 && side.color) {
                this.append(parent, "path", { d: paths[i], ...styleOf(side) });
            }
        });
    }

    /** An SVG on the page has its style from the style sheets, which the file does not have. */
    private copy(original: SVGSVGElement, parent: Element, place: Attributes) {
        const copy = original.cloneNode(true) as SVGSVGElement;
        const copies = [copy, ...copy.querySelectorAll("*")];
        [original, ...original.querySelectorAll("*")].forEach((element, i) => {
            const style = getComputedStyle(element);
            for (const name of SVG_STYLES) {
                const value = style.getPropertyValue(name);
                const color = name === "fill" || name === "stroke" ? readColor(value) : undefined;
                if (color) {
                    setAttributes(copies[i], paint(name, color));
                } else if (value) {
                    copies[i].setAttribute(name, value);
                }
            }
            copies[i].removeAttribute("class");
            copies[i].removeAttribute("style");
        });
        // Without a view box, the drawing has the size of the element before the page scaled it
        const { width, height } = getComputedStyle(original);
        setAttributes(copy, original.hasAttribute("viewBox")
            ? place
            : { ...place, viewBox: `0 0 ${parseFloat(width)} ${parseFloat(height)}` });
        parent.appendChild(copy);
    }

    /**
     * Every line of a text is a text of its own, with the width that it has on the page. An upright text is read from the
     * bottom to the top: it is a level line that is turned, so its place is measured along the line too.
     */
    private drawText(text: Text, style: CSSStyleDeclaration, parent: Element) {
        const isUpright = style.writingMode.startsWith("vertical");
        const { left: x, top: y } = this.origin;
        const place = (box: DOMRect) => isUpright
            ? { left: y - box.bottom, right: y - box.top, top: box.left - x, height: box.width }
            : { left: box.left - x, right: box.right - x, top: box.top - y, height: box.height };
        const range = document.createRange();
        const lines: { text: string, left: number, right: number, top: number, height: number }[] = [];
        [...text.data.matchAll(/[^]/gu)].forEach(({ 0: letter, index }) => {
            range.setStart(text, index);
            range.setEnd(text, index + letter.length);
            const rect = range.getClientRects()[0];
            const box = rect && place(rect);
            const line = lines.at(-1);
            const isSpace = /\s/.test(letter);
            if (!box || box.right === box.left) {
                return;
            }
            if (line && Math.abs(box.top - line.top) < 2) {
                line.text += isSpace ? " " : letter;
                line.right = isSpace ? line.right : box.right;
            } else if (!isSpace) {
                lines.push({ text: letter, ...box });
            }
        });
        const color = readColor(style.color);
        if (!color) {
            return;
        }
        for (const line of lines) {
            this.append(parent, "text", {
                x: line.left,
                y: line.top + BASELINE * line.height,
                ...isUpright ? { transform: "rotate(-90)" } : {},
                textLength: line.right - line.left,
                lengthAdjust: "spacingAndGlyphs",
                "font-family": style.fontFamily,
                "font-size": style.fontSize,
                ...style.fontStyle === "italic" ? { "font-style": "italic" } : {},
                ...style.fontWeight === "400" ? {} : { "font-weight": style.fontWeight },
                ...paint("fill", color)
            }).textContent = line.text.trimEnd();
        }
    }
}

const paint = (name: string, { hex, opacity }: Color): Attributes =>
    ({ [name]: hex, ...opacity < 1 ? { [`${name}-opacity`]: opacity } : {} });

function setAttributes(element: Element, attributes: Attributes) {
    for (const [name, value] of Object.entries(attributes)) {
        element.setAttribute(name, `${typeof value === "number" ? Math.round(1000 * value) / 1000 : value}`);
    }
}

/**
 * An image of a part of the page as it is now, with shapes and texts that can be edited in a drawing program. It has
 * all of the figure, also what is only visible after scrolling.
 */
export function figureSvg(figure: HTMLElement): SVGSVGElement {
    const scrolled = [...figure.querySelectorAll("*")].flatMap(element =>
        element.scrollLeft > 0 || element.scrollTop > 0
            ? [{ element, left: element.scrollLeft, top: element.scrollTop }]
            : []);
    scrolled.forEach(({ element }) => element.scrollTo(0, 0));
    figure.classList.add(WHOLE);
    try {
        return new FigureWriter(figure).write();
    } finally {
        figure.classList.remove(WHOLE);
        scrolled.forEach(({ element, left, top }) => element.scrollTo(left, top));
    }
}
