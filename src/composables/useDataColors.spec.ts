import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ColorPalette } from "unipept-visualizations";
import useDataColors from "./useDataColors";

/** The page with the tokens of the site. */
const pageWithTokens = () => {
    const css = readFileSync(new URL("../styles/docs-tokens.css", import.meta.url), "utf8");
    vi.stubGlobal("document", {});
    vi.stubGlobal("getComputedStyle", () => ({
        getPropertyValue: (name: string) => css.match(new RegExp(`${name}:([^;]*);`))?.[1] ?? ""
    }));
};

describe("useDataColors", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("gives the first seventeen colours of the default palette of the icicle, without the grey eighth", () => {
        pageWithTokens();
        const icicle = ColorPalette.FIXED_COLORS.filter((_: string, i: number) => i % 2 === 0);

        expect(useDataColors()).toEqual([...icicle.slice(0, 7), ...icicle.slice(8, 17)]);
        expect(icicle[7]).toBe("#7f7f7f");
    });
});
