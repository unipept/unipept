import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ColorPalette } from "unipept-visualizations";
import useDataColors, { DATA_COLORS } from "./useDataColors";

describe("useDataColors", () => {
    it("reads the sixteen tokens in order", () => {
        const values: Record<string, string> = Object.fromEntries(DATA_COLORS.map((_, i) => [`--docs-data-${i + 1}`, ` #0000${String(i).padStart(2, "0")} `]));

        expect(useDataColors(name => values[name] ?? "")).toEqual(DATA_COLORS.map((_, i) => `#0000${String(i).padStart(2, "0")}`));
    });

    it("uses the default colour of a token that is not set", () => {
        const colors = useDataColors(name => name === "--docs-data-2" ? "#123456" : "");

        expect(colors).toEqual([DATA_COLORS[0], "#123456", ...DATA_COLORS.slice(2)]);
    });

    it("gives the default colours without a document", () => {
        expect(useDataColors()).toEqual(DATA_COLORS);
    });

    it("has the colours of the tokens in docs-tokens.css", () => {
        const css = readFileSync(new URL("../styles/docs-tokens.css", import.meta.url), "utf8");
        const tokens = DATA_COLORS.map((_, i) => css.match(new RegExp(`--docs-data-${i + 1}:\\s*(#[0-9a-f]{6});`, "i"))?.[1]);

        expect(tokens).toEqual(DATA_COLORS);
    });

    it("has the first seventeen colours of the default palette of the icicle, without the grey eighth", () => {
        const icicle = ColorPalette.FIXED_COLORS.filter((_: string, i: number) => i % 2 === 0);

        expect(DATA_COLORS).toEqual([...icicle.slice(0, 7), ...icicle.slice(8, 17)]);
        expect(icicle[7]).toBe("#7f7f7f");
    });
});
