// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import mountComponent, { choose, chooseIn, rowNames, segments, type } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { annotationOf, ontologyWith } from "../../../../../tests/unit/reportFakes";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import SinglePeptideGoCard from "./SinglePeptideGoCard.vue";
import SinglePeptideGoChart from "../parts/SinglePeptideGoChart.vue";

const { download, askQuickGo } = vi.hoisted(() => ({ download: vi.fn(), askQuickGo: vi.fn((_: string) => new Promise(() => {})) }));

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/composables/useCsvDownload", async original => ({ ...await original<object>(), default: () => ({ download }) }));
// The QuickGO charts come from a web worker, which the test environment has not; the chart shows its loading state.
vi.mock("@/composables/communication/quick-go/useQuickGo", () => ({ default: () => ({ process: askQuickGo }) }));

const FUNCTIONS = Array.from({ length: 6 }, (_, i) => ({
    code: `GO:000000${i}`, name: `function ${i}`, namespace: GoNamespace.MolecularFunction
}));
const COMPONENT = { code: "GO:0000100", name: "component 1", namespace: GoNamespace.CellularComponent };

/** The number of matched proteins with each term: function 0 is on the most proteins. */
const ALL = { ...Object.fromEntries(FUNCTIONS.map((term, i) => [term.code, 10 - i])), [COMPONENT.code]: 2 };

const mountCard = (annotations: Record<string, number> = ALL, annotated = 10) => {
    const pinia = ontologyWith({ functions: [...FUNCTIONS, COMPONENT] });
    const assay = fakePeptideAssay({
        peptide: "AALTER",
        proteins: Array.from({ length: 12 }, (_, i) => fakeProtein(`P${i}`, 2)),
        data: { proteinCounts: { all: annotated, EC: 0, GO: annotated, IPR: 0 }, annotations }
    });
    return mountComponent(SinglePeptideGoCard, { annotation: annotationOf(assay, "go-terms"), peptide: "AALTER" }, {}, [pinia]);
};

describe("SinglePeptideGoCard", () => {
    beforeEach(() => {
        download.mockReset().mockResolvedValue(true);
        askQuickGo.mockClear();
    });

    it("shows the counts and starts on the first namespace with terms", async () => {
        const { page } = await mountCard();

        expect(page.get("h3#go-terms").text()).toBe("GO terms");
        expect(page.get(".report-card__result").text()).toBe("10 proteins · 7 terms");
        expect(segments(page)).toEqual([["Biological process 0", false], ["Cellular component 1", true], ["Molecular function 6", false]]);
        expect(rowNames(page)).toEqual(["component 1"]);
    });

    it("shows the terms of the chosen namespace, five per page, most proteins first", async () => {
        const { page } = await mountCard();

        await choose(page, "Molecular function");

        expect(rowNames(page)).toEqual(["function 0", "function 1", "function 2", "function 3", "function 4"]);
        expect(page.get(".docs-row a").text()).toBe("GO:0000000");
        expect(page.get(".control-pager__range").text()).toBe("1–5 of 6");
    });

    it("asks QuickGO for the chart of the terms of the chosen namespace", async () => {
        const { page, wrapper } = await mountCard();
        expect(askQuickGo.mock.calls).toEqual([[expect.stringContaining("/GO:0000100/chart")]]);

        await choose(page, "Molecular function");

        expect(askQuickGo.mock.lastCall).toEqual([expect.stringContaining("/GO:0000000,GO:0000001,GO:0000002/chart")]);
        expect(wrapper.getComponent(SinglePeptideGoChart).props()).toMatchObject({ namespace: "Molecular function", peptide: "AALTER" });
    });

    it("says why a namespace has no terms, and shows no chart then", async () => {
        const { page } = await mountCard();

        await choose(page, "Biological process");

        expect(page.get(".spa-report__empty").text()).toBe("No GO term for biological process is on more than 5% of the proteins with a GO term.");
        expect(page.find(".spa-report__thumb").exists()).toBe(false);
    });

    it("filters the terms, but not the chart", async () => {
        const { page, wrapper } = await mountCard();
        await choose(page, "Molecular function");
        const chart = () => wrapper.getComponent(SinglePeptideGoChart).props("terms").map((term: { name: string }) => term.name);

        await type(page, "Filter the GO terms", "FUNCTION 5");
        expect(rowNames(page)).toEqual(["function 5"]);
        expect(chart()).toEqual(FUNCTIONS.map(term => term.name));

        await type(page, "Filter the GO terms", "kinase");
        expect(page.get(".spa-report__empty").text()).toBe('No GO term in this list matches "kinase"');
        expect(chart()).toHaveLength(6);
    });

    it("downloads the terms that the filter shows, of the chosen namespace", async () => {
        const { page } = await mountCard();
        await choose(page, "Molecular function");
        await type(page, "Filter the GO terms", "0000002");

        await chooseIn(page, "Download the table", "Semicolon");

        expect(download.mock.calls).toEqual([[[["proteins", "go term", "name"], ["8", "GO:0000002", "function 2"]], "unipept_AALTER_go_table.csv", ";"]]);
    });

    it("shows only the line without controls when no matched protein has a GO term", async () => {
        const { page } = await mountCard({}, 0);

        expect(page.get(".spa-report__empty").text()).toBe("No matched protein has a GO term.");
        expect(page.find("button").exists()).toBe(false);
    });

    it("says that no term is on enough proteins when the proteins have terms, but the list has none", async () => {
        const { page } = await mountCard({}, 10);

        expect(page.get(".spa-report__empty").text())
            .toBe("10 of the 12 matched proteins have a GO term, but no term is on more than 5% of them.");
    });
});
