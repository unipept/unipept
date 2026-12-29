// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { h, nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { text } from "../../../../../tests/unit/studyReport";
import mountComponent, { choose, openedDetails, type Page, toggleDetails, type } from "../../../../../tests/unit/mountComponent";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import { TAXON_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import MakersCard from "./MakersCard.vue";
import type { ShownPathway } from "./ShownPathway";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);

const averages: [number, number] = [0.1, 0.2];
const microbes = (kind: string, count: number) => Array.from({ length: count }, (_, i) =>
    ({ id: i + 1, kind, name: `${kind[0].toUpperCase()}${kind.slice(1)} ${i + 1}`, averages, first: [], second: [] }));
const pathways = (name: string, count: number) => Array.from({ length: count }, (_, i): ShownPathway => ({
    key: `${name} ${i + 1}`, name: `${name} ${i + 1}`, otherNames: [], averages, first: [], second: [],
    // The last species is not in the table
    makers: { ...noMakers(), species: new Map([1, 2, 7].map(id => [id, { microbe: id, pathway: name, averages: [0, id / 100] }])) }
}));
const noMakers = () => Object.fromEntries(TAXON_RANKS.map(rank => [rank, new Map()])) as ShownPathway["makers"];
/** A pathway of which each of so many species makes more than the one before it. */
const makes = (name: string, count: number): ShownPathway => ({
    ...pathways(name, 1)[0], averages: [0.1, 0.9],
    makers: {
        ...noMakers(),
        species: new Map(Array.from({ length: count }, (_, i) =>
            [i + 1, { microbe: i + 1, pathway: name, averages: [0, (i + 1) / 200] }]))
    }
});
const mount = (props: object) => mountComponent(MakersCard, {
    pathways: pathways("Large", 12), clear: pathways("Clear", 9), taxa: microbes("species", 7),
    mostTaxa: 7, rank: "species", isLoading: false, ...props
}, {
    pathway: ({ pathway }) => h("p", `About ${pathway.name}`), microbe: ({ microbe }) => h("p", `About ${microbe.name}`)
});
const rows = (page: Page) => page.findAll("tbody th").map(text);

describe("MakersCard", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        const project = useProjectAnalysisStore();
        for (const name of ["Healthy", "Ill"]) {
            const group = project.addGroup(name);
            for (const sample of ["1", "2", "3"]) {
                project.addAnalysis(group, sample, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
            }
        }
    });

    it("shows eight pathways on a page, and the first ones after a change of the list", async () => {
        const { page } = await mount({});
        expect(rows(page)).toHaveLength(8);

        await page.get("[aria-label='Next pathways']").trigger("click");
        expect(rows(page)).toEqual(["Clear 9"]);

        await choose(page, "All pathways");
        await vi.waitFor(() => expect(rows(page)[0]).toBe("Large 1"));
        expect(rows(page)).toHaveLength(8);
        expect(page.findAll(".control-pager__range").map(text)).toEqual(["1–8 of 12 pathways"]);
    });

    it("keeps the search when only a few pathways change clearly, and at a rank with a few microbes", async () => {
        const { page } = await mount({
            pathways: pathways("Large", 2), clear: pathways("Clear", 1), taxa: microbes("family", 2), rank: "family"
        });
        expect(page.find("[aria-label='Find a pathway or family']").exists()).toBe(true);
    });

    it("has no search when everything is seen at once", async () => {
        const { page } = await mount({
            pathways: pathways("Large", 2), clear: [], taxa: microbes("family", 2), mostTaxa: 2, rank: "family"
        });
        expect(page.find("input").exists()).toBe(false);
    });

    it("stays at the same pathways when the rank changes", async () => {
        const { page, props } = await mount({});
        await page.get("[aria-label='Next pathways']").trigger("click");
        await toggleDetails(page, "Clear 9");

        Object.assign(props, { rank: "family", taxa: microbes("family", 2) });
        await vi.waitFor(() => expect(text(page.get("thead"))).toContain("Family 1"));
        expect(rows(page)).toEqual(["Clear 9"]);
        expect(openedDetails(page)).toEqual(["Clear 9"]);
    });

    it("has no table, pages or downloads at a rank without microbes", async () => {
        const { page } = await mount({ taxa: [] });

        expect(page.get(".makers-card__none").text()).toContain("Choose a higher rank.");
        expect(page.find("table").exists()).toBe(false);
        expect(page.find(".control-pager").exists()).toBe(false);
        expect(page.find("[aria-label^='Download']").exists()).toBe(false);
        // The user can still choose another rank
        expect(page.find("[aria-label^='Rank']").exists()).toBe(true);
    });

    it("shows many species in narrow columns with pages, the largest makers of the pathways first", async () => {
        const { page, props } = await mount({ taxa: microbes("species", 16), clear: [makes("One", 16)] });
        const columns = () => page.findAll("thead em").map(text);
        const range = () => text(page.get(".control-pager__range"));

        expect(page.find(".makers-card__table--narrow").exists()).toBe(true);
        expect(columns()).toEqual(Array.from({ length: 12 }, (_, i) => `Species ${16 - i}`));
        expect(range()).toBe("1–12 of 16 species");
        expect(text(page.get(".report-card__footer"))).toContain("The species that make most of these pathways come first.");
        await page.get("[aria-label='Next species']").trigger("click");
        expect(columns()).toEqual(["Species 4", "Species 3", "Species 2", "Species 1"]);
        // The discs have the scale of the first page, and the rest is written
        const radii = page.findAll("tbody .maker-discs__second").map(disc => Number(disc.attributes("r")));
        expect(radii[0]).toBeCloseTo(17 * Math.sqrt(4 / 16), 10);
        expect(page.get("tbody tr").findAll("td").at(-3)!.text()).toMatch(/^10% → [\d.]+%$/);

        // A species that makes none of the pathways has no column
        props.clear = [makes("Other", 9)];
        await nextTick();
        expect(columns()).toEqual(Array.from({ length: 9 }, (_, i) => `Species ${9 - i}`));
        expect(page.find(".control-pager").exists()).toBe(false);
    });

    it("shows a few species in wide columns, the largest one first", async () => {
        const { page } = await mount({ taxa: microbes("species", 3), clear: [makes("One", 3)] });

        expect(page.find(".makers-card__table--narrow").exists()).toBe(false);
        expect(page.findAll("thead em").map(text)).toEqual(["Species 1", "Species 2", "Species 3"]);
        expect(text(page.get("thead"))).toContain("10% → 20%");
    });

    it("finds a species that is not in the table, or a pathway", async () => {
        const { page } = await mount({});
        const columns = () => page.findAll("thead em").map(text);

        await type(page, "Find a pathway or species", "species 7");
        expect(columns()).toEqual(["Species 7"]);
        expect(rows(page)).toHaveLength(8);

        await type(page, "Find a pathway or species", "clear 9");
        expect(columns()).toHaveLength(3);
        expect(rows(page)).toEqual(["Clear 9"]);

        await type(page, "Find a pathway or species", "nothing");
        expect(page.find("table").exists()).toBe(false);
        expect(page.get(".makers-card__none").text()).toBe("No pathway or species matches “nothing”.");
        expect(page.find(".report-card__footer").exists()).toBe(false);
    });

    it("gives what is left of a pathway a column of its own, without a test", async () => {
        const { page, props } = await mount({ taxa: microbes("species", 6) });

        expect(text(page.get("thead"))).toContain("Other or unknown");
        const row = page.get("tbody tr");
        expect(row.findAll(".maker-discs").map(discs => discs.attributes("aria-label")))
            .toEqual(["0% → 1.0%, too little to test", "0% → 2.0%, too little to test", "10% → 17%"]);
        // The area follows from the largest part of the row
        const radii = row.findAll(".maker-discs__second").map(disc => Number(disc.attributes("r")));
        expect(radii[2]).toBe(17);
        expect(radii[0]).toBeCloseTo(17 * Math.sqrt(1 / 17), 10);

        props.clear = [{ ...pathways("Clear", 1)[0], averages: [0, 0.032] }];
        await nextTick();
        expect(text(page.get("thead"))).not.toContain("Other or unknown");
        expect(page.findAll("tbody .maker-discs")).toHaveLength(2);
    });

    it("gives the numbers of the cell that the mouse is on", async () => {
        const { page } = await mount({ taxa: microbes("species", 6) });
        const tooltip = () => page.findAll(".makers-card__tooltip").map(element => element.findAll("b, span").map(text));
        const cells = page.get("tbody tr").findAll(".makers-card__microbe");
        expect(tooltip()).toEqual([]);

        await cells[0].trigger("mouseenter");
        expect(tooltip()).toEqual([["Species 1", "Clear 1", "0% → 1.0%, too little to test"]]);
        await cells[0].trigger("mouseleave");
        await cells.at(-1)!.trigger("mouseenter");
        expect(tooltip()).toEqual([["Other or unknown", "Clear 1", "10% → 17%"]]);
        await cells.at(-1)!.trigger("mouseleave");
        expect(tooltip()).toEqual([]);

        // The cell goes away below the mouse
        await cells[0].trigger("mouseenter");
        await page.get("[aria-label='Next pathways']").trigger("click");
        expect(tooltip()).toEqual([]);
    });

    it("gives no verdict when the groups are too small", async () => {
        const project = useProjectAnalysisStore();
        project.groups[0].removeAnalysis(project.groups[0].analyses[0].id);
        const { page } = await mount({ taxa: microbes("species", 6) });

        expect(page.get("tbody .maker-discs").attributes("aria-label")).toBe("0% → 1.0%");
        expect(page.findAll(".makers-card__legend").map(text)).toEqual(["Healthy", "Ill"]);
    });

    it("has no such remarks when everything is there", async () => {
        const { page } = await mount({ clear: [], pathways: pathways("Large", 8), taxa: microbes("species", 6) });

        expect(rows(page)).toHaveLength(8);
        expect(page.find(".control-pager").exists()).toBe(false);
        expect(page.find(".report-card__footer").exists()).toBe(false);
    });

    it("opens the details of one pathway or microbe at a time", async () => {
        const { page } = await mount({});
        const details = () => page.findAll("tbody td[colspan]").map(text);
        expect(openedDetails(page)).toEqual([]);
        expect(details()).toEqual([]);

        await toggleDetails(page, "Clear 1");
        expect(openedDetails(page)).toEqual(["Clear 1"]);
        expect(details()).toEqual(["About Clear 1"]);

        await toggleDetails(page, "Species 2");
        expect(openedDetails(page)).toEqual(["Species 2"]);
        expect(details()).toEqual(["About Species 2"]);
        await toggleDetails(page, "Clear 3");
        expect(openedDetails(page)).toEqual(["Clear 3"]);
        expect(details()).toEqual(["About Clear 3"]);
        await toggleDetails(page, "Clear 3");
        expect(openedDetails(page)).toEqual([]);
        expect(details()).toEqual([]);
    });
});
