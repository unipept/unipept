// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import mountComponent, { choose, rowNames, segments, type } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { annotationOf, ontologyWith } from "../../../../../tests/unit/reportFakes";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import SinglePeptideGoCard from "./SinglePeptideGoCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));

const FUNCTIONS = Array.from({ length: 6 }, (_, i) => ({
    code: `GO:000000${i}`, name: `function ${i}`, namespace: GoNamespace.MolecularFunction
}));
const COMPONENT = { code: "GO:0000100", name: "component 1", namespace: GoNamespace.CellularComponent };

/** The number of matched proteins with each term: function 0 is on the most proteins. */
const ALL = { ...Object.fromEntries(FUNCTIONS.map((term, i) => [term.code, 10 - i])), [COMPONENT.code]: 2 };

const mountCard = (annotations: Record<string, number> = ALL, annotated = 10) => {
    const pinia = ontologyWith({ functions: [...FUNCTIONS, COMPONENT] });
    const assay = fakePeptideAssay({
        proteins: Array.from({ length: 12 }, (_, i) => fakeProtein(`P${i}`, 2)),
        data: { proteinCounts: { all: annotated, EC: 0, GO: annotated, IPR: 0 }, annotations }
    });
    return mountComponent(SinglePeptideGoCard, { annotation: annotationOf(assay, "go-terms") }, {}, [pinia]);
};

describe("SinglePeptideGoCard", () => {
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

    it("says why a namespace has no terms", async () => {
        const { page } = await mountCard();

        await choose(page, "Biological process");

        expect(page.get(".spa-report__empty").text()).toBe("No GO term for biological process is on more than 5% of the proteins with a GO term.");
    });

    it("filters the terms", async () => {
        const { page } = await mountCard();
        await choose(page, "Molecular function");

        await type(page, "Filter the GO terms", "FUNCTION 5");
        expect(rowNames(page)).toEqual(["function 5"]);

        await type(page, "Filter the GO terms", "kinase");
        expect(page.get(".spa-report__empty").text()).toBe('No GO term in this list matches "kinase"');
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
