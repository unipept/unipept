import { describe, expect, it, vi } from "vitest";
import renderComponent from "../../../../tests/unit/renderComponent";
import { routerAt } from "../../../../tests/unit/reportFakes";
import SinglePeptideSearchBar from "./SinglePeptideSearchBar.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const search = (html: string) => html.match(/<button type="button"[^>]*class="[^"]*spa-search__submit[^"]*"[^>]*>|<button type="submit"[^>]*>/)![0];
const chips = (html: string) => [...html.matchAll(/<(?:span|div|button)[^>]*class="(v-chip [^"]*)"[^>]*>/g)].map(m => m[1]);

describe("SinglePeptideSearchBar", () => {
    it("shows the peptide of the result and its settings, without an error for a sequence it has not checked", async () => {
        const html = await renderComponent(SinglePeptideSearchBar, { sequence: "AB1", equateIl: true, tryptic: false }, {}, [await routerAt("/spa/AB1")]);

        expect(html).toMatch(/<input value="AB1"[^>]*aria-label="Peptide sequence"/);
        expect(html).not.toContain("v-input--error");
        expect(chips(html).map(chip => chip.includes("spa-search__setting--on"))).toEqual([true, false]);
        expect(search(html)).not.toContain("disabled");
    });

    it("has the large field and an example placeholder on the start page", async () => {
        const html = await renderComponent(SinglePeptideSearchBar, { large: true }, {}, [await routerAt("/spa")]);

        expect(html).toMatch(/<input value[^>]*placeholder="Peptide sequence, for example VVGLSTLPEIYEK"/);
        expect(html).toContain("spa-search--large");
    });

    it("shows the progress and disables the search and the settings while a peptide is analysed", async () => {
        const html = await renderComponent(SinglePeptideSearchBar, { sequence: "AALTER", analysing: true, loading: true }, {}, [await routerAt("/spa/AALTER")]);

        expect(html).toContain("spa-search__progress");
        expect(search(html)).toContain("disabled");
        expect(chips(html).every(chip => chip.includes("v-chip--disabled"))).toBe(true);
        expect(html).toMatch(/<input value="AALTER"(?![^>]*disabled)[^>]*>/);
    });

    it("keeps everything enabled during the first moment of an analysis, before the progress shows", async () => {
        const html = await renderComponent(SinglePeptideSearchBar, { sequence: "AALTER", analysing: true }, {}, [await routerAt("/spa/AALTER")]);

        expect(html).not.toContain("spa-search__progress");
        expect(search(html)).not.toContain("disabled");
    });
});
