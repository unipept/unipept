// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { h, nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { click, text } from "../../../../../tests/unit/studyReport";
import mountComponent, { choose, openedDetails, type Page, toggleDetails } from "../../../../../tests/unit/mountComponent";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import MakersCard from "./MakersCard.vue";
import type { ShownPathway } from "./ShownPathway";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);

const averages: [number, number] = [0.1, 0.2];
const microbes = (kind: string, count: number) => Array.from({ length: count }, (_, i) =>
    ({ id: i + 1, kind, name: `${kind} ${i + 1}`, averages, first: [], second: [] }));
const pathways = (name: string, count: number) => Array.from({ length: count }, (_, i): ShownPathway => ({
    key: `${name} ${i + 1}`, name: `${name} ${i + 1}`, otherNames: [], averages, first: [], second: [],
    // The last species is not in the table
    makers: { species: new Map([1, 2, 7].map(id => [id, { microbe: id, pathway: name, averages: [0, id / 100] }])), family: new Map() }
}));
const mount = (props: object) => mountComponent(MakersCard, {
    pathways: pathways("Large", 12), clear: pathways("Clear", 9), species: microbes("Species", 7),
    families: microbes("Family", 2), ...props
}, {
    pathway: ({ pathway }) => h("p", `About ${pathway.name}`), microbe: ({ microbe }) => h("p", `About ${microbe.name}`)
});
const rows = (page: Page) => page.findAll("tbody th").map(text);
const buttons = (page: Page) => page.findAll("button").map(button => button.text());

describe("MakersCard", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        const project = useProjectAnalysisStore();
        for (const name of ["Healthy", "Ill"]) {
            project.addAnalysis(project.addGroup(name), "1", "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    });

    it("shows eight pathways first, also after a change of the list", async () => {
        const { page } = await mount({});
        expect(rows(page)).toHaveLength(8);

        await click(page, "Show all 9 pathways");
        expect(rows(page)).toHaveLength(9);
        expect(buttons(page)).toContain("Show fewer pathways");

        await choose(page, "Largest pathways");
        await vi.waitFor(() => expect(rows(page)[0]).toBe("Large 1"));
        expect(rows(page)).toHaveLength(8);
        expect(buttons(page)).toContain("Show all 12 pathways");
    });

    it("shows the six largest species, and tells that there are more", async () => {
        const { page } = await mount({});

        expect(page.findAll("thead em").map(text))
            .toEqual(["Species 1", "Species 2", "Species 3", "Species 4", "Species 5", "Species 6"]);
        expect(text(page.get(".report-card__footer"))).toContain("These are the 6 largest of 7 species.");
    });

    it("gives what is left of a pathway a column of its own, without a test", async () => {
        const { page, props } = await mount({});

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

    it("has no such remarks when everything is there", async () => {
        const { page } = await mount({ clear: [], pathways: pathways("Large", 8), species: microbes("Species", 6) });

        expect(rows(page)).toHaveLength(8);
        expect(buttons(page).filter(name => name.startsWith("Show"))).toEqual([]);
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
