import { describe, expect, it } from "vitest";
import { svgDataUrl } from "@/logic/utils/SvgImage";

describe("svgDataUrl", () => {
    it("keeps the characters outside Latin-1, such as the ellipsis of a cut label", () => {
        const svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><text>Saccharomycet… Ωmega 酵母</text></svg>";

        const url = svgDataUrl(svg);

        expect(url.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);
        expect(decodeURIComponent(url.split(",")[1])).toBe(svg);
    });

    it("escapes the characters that end or split a URL", () => {
        const url = svgDataUrl("<svg><a href=\"#x\">50% & more</a></svg>");

        expect(url.split(",")[1]).not.toMatch(/[#"<> ]/);
        expect(decodeURIComponent(url.split(",")[1])).toBe("<svg><a href=\"#x\">50% & more</a></svg>");
    });
});
