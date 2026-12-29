// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as d3 from "d3";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { choose, type Page } from "../../../../../tests/unit/mountComponent";
import { click, text } from "../../../../../tests/unit/studyReport";
import type { OrganismNode } from "@/logic/processors/study/OrganismTree";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import AllOrganismsCard from "./AllOrganismsCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);

const node = (
    id: number, name: string, rank: OrganismNode["extra"]["rank"], averages: [number, number], change?: number, children: OrganismNode[] = []
): OrganismNode => {
    const count = (averages[0] + averages[1]) / 2;
    return {
        id, name, count, selfCount: count - children.reduce((sum, child) => sum + child.count, 0), children,
        extra: { rank, averages, change: change === undefined ? undefined : { change, isClear: change !== 0 } }
    };
};
const tree = () => node(1, "All organisms", "root", [1, 1], undefined, [node(2, "Bacteria", "domain", [0.8, 1], 0.5, [
    node(10, "Bacillota", "phylum", [0.2, 0.6], 1, [node(40, "Lachnospiraceae", "family", [0.2, 0.6], 1, [
        node(60, "Blautia obeum", "species", [0.1, 0.4], 2), node(61, "Blautia wexlerae", "species", [0.1, 0.2], 0)
    ])]),
    node(11, "Bacteroidota", "phylum", [0.7, 0.3], -1, [node(41, "Bacteroidaceae", "family", [0.7, 0.3], -1)]),
    node(12, "Fusobacteriota", "phylum", [0.1, 0.1], 0)
])]);

const styles = {
    "--ui-more": "#cf7420", "--ui-less": "#5878a3", "--ui-taxon-other": "#c4c9d4",
    "--ui-more-unsure": "#e6b17c", "--ui-less-unsure": "#a9bcd8", "--ui-more-and-less": "#c3a6bd", "--ui-data-1": "#1f77b4"
};
const cell = (page: Page, name: string) => page.findAll(".cell").find(one => one.attributes("aria-label")!.startsWith(name))!;
const names = (page: Page) => page.findAll(".cell").map(one => one.attributes("aria-label")!.split(",")[0]);
const color = (page: Page, name: string) => cell(page, name).get<SVGElement>("rect").element.style.fill;
const arcName = (arc: Element) => d3.select<Element, { data: OrganismNode }>(arc).datum().data.name;
const chosen = (page: Page) => page.find(".all-organisms__chosen");

describe("AllOrganismsCard", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        const project = useProjectAnalysisStore();
        for (const name of ["Healthy", "Ill"]) {
            const group = project.addGroup(name);
            [1, 2, 3].forEach(i => project.addAnalysis(group, `${name} ${i}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG }));
        }
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
        vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
        // The zoom animation reads the transform of the labels, which happy-dom cannot give
        Object.assign(SVGTransformList.prototype, { consolidate: () => null });
        Object.entries(styles).forEach(([name, value]) => document.documentElement.style.setProperty(name, value));
    });
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        document.documentElement.removeAttribute("style");
    });

    it("shows all organisms in the colours of their changes", async () => {
        const { page } = await mountComponent(AllOrganismsCard, { tree: tree() });

        expect(names(page)).toEqual(expect.arrayContaining(["Bacteria", "Bacillota", "Lachnospiraceae", "Blautia obeum"]));
        expect(["Bacteria", "Bacillota", "Bacteroidota", "Blautia wexlerae"].map(name => color(page, name)))
            .toEqual([styles["--ui-more"], styles["--ui-more"], styles["--ui-less"], styles["--ui-taxon-other"]]);
        expect(page.findAll(".card-legend li").map(text).slice(0, 2)).toEqual(["clearly more", "clearly less"]);
        expect(chosen(page).exists()).toBe(false);
    });

    it("has a lighter colour for a taxon in which only a part changes", async () => {
        const family = (id: number, change: number) => node(id, `Family ${id}`, "family", [0.1, 0.1], change);
        const { page } = await mountComponent(AllOrganismsCard, {
            tree: node(1, "All organisms", "root", [1, 1], undefined, [
                node(10, "Both", "phylum", [0.4, 0.4], 0, [family(40, 1), family(41, -1)]),
                node(11, "Gain", "phylum", [0.3, 0.3], 0, [family(42, 1), family(43, 0)]),
                node(12, "Loss", "phylum", [0.3, 0.3], undefined, [family(44, -1)])
            ])
        });

        expect(["Both", "Gain", "Loss", "Family 43"].map(name => color(page, name))).toEqual([
            styles["--ui-more-and-less"], styles["--ui-more-unsure"], styles["--ui-less-unsure"], styles["--ui-taxon-other"]
        ]);
    });

    it("leaves a place without a colour for what has no known name", async () => {
        const { page } = await mountComponent(AllOrganismsCard, {
            tree: node(1, "All organisms", "root", [1, 1], undefined, [node(2, "Bacteria", "domain", [1, 1], 0, [
                node(10, "Bacillota", "phylum", [0.7, 0.5], 1)
            ])])
        });

        expect(cell(page, "No known name").attributes("aria-label")).toBe("No known name, 40%");
        expect(color(page, "No known name")).toBe("none");

        const all = names(page);
        await cell(page, "No known name").trigger("keydown", { key: "Enter" });
        expect(names(page)).toEqual(all);
        await cell(page, "Bacillota").trigger("keydown", { key: "Enter" });
        expect(names(page)).not.toEqual(all);
    });

    it("shows the name of a group in the tooltip as it is, also when it looks like HTML", async () => {
        useProjectAnalysisStore().groups[1].updateName("<img src=x>");
        // happy-dom has no popovers
        Object.assign(HTMLElement.prototype, { showPopover: vi.fn(), hidePopover: vi.fn() });
        const { page } = await mountComponent(AllOrganismsCard, {
            tree: node(1, "All organisms", "root", [1, 1], undefined, [node(10, "Bacillota", "phylum", [0, 1], 1)])
        });

        await cell(page, "Bacillota").trigger("mouseenter", { clientX: 1, clientY: 1 });
        await cell(page, "Bacillota").trigger("mouseover", { clientX: 1, clientY: 1 });

        expect(document.body.textContent).toContain("only in <img src=x>, clear");
        expect(document.body.querySelector("img")).toBeNull();
    });

    it("tells about the taxon that the user zooms in to, and leads to its species", async () => {
        const { page, wrapper } = await mountComponent(AllOrganismsCard, { tree: tree() });

        await cell(page, "Lachnospiraceae").trigger("click");
        expect(text(chosen(page))).toContain("Lachnospiraceae");
        expect(text(chosen(page))).toContain("family, part of the whole sample 20% → 60%");
        await click(page, "Show its 2 species in the table");
        expect(wrapper.emitted("show")).toEqual([["species", "Lachnospiraceae"]]);
    });

    it("leads to the taxon itself when nothing smaller is known", async () => {
        const { page, wrapper } = await mountComponent(AllOrganismsCard, { tree: tree() });

        await cell(page, "Bacteroidaceae").trigger("click");
        await click(page, "Show it in the table");
        expect(wrapper.emitted("show")).toEqual([["family", "Bacteroidaceae"]]);

        await page.get("[aria-label='Reset the view']").trigger("click");
        expect(chosen(page).exists()).toBe(false);
        await cell(page, "Bacteroidota").trigger("click");
        expect(chosen(page).find("button").text()).toBe("Show its 1 family in the table");
        await page.get("[aria-label='Reset the view']").trigger("click");
        await cell(page, "Fusobacteriota").trigger("click");
        expect(chosen(page).find("button").exists()).toBe(false);
    });

    it("keeps the zoom when the colours change to the branches", async () => {
        const { page } = await mountComponent(AllOrganismsCard, { tree: tree() });
        await cell(page, "Bacteroidota").trigger("click");

        await choose(page, "Branches");
        await flushPromises();
        expect(names(page)).toEqual(["Bacteroidota", "Bacteroidaceae"]);
        expect(color(page, "Bacteroidota")).not.toBe(styles["--ui-less"]);
        expect(text(chosen(page))).toContain("Bacteroidota");
        expect(text(page.get(".card-legend"))).not.toContain("clearly more");
    });

    it("can show a sunburst, from the start", async () => {
        // It measures its labels, which happy-dom cannot do
        vi.stubGlobal("OffscreenCanvas", undefined);
        Object.assign(SVGElement.prototype, { getComputedTextLength: () => 50 });
        const { page } = await mountComponent(AllOrganismsCard, { tree: tree() });
        await cell(page, "Bacteroidota").trigger("click");

        await choose(page, "Sunburst");
        await vi.waitFor(() => expect(page.findAll(".arc").length).toBeGreaterThan(3));
        expect(chosen(page).exists()).toBe(false);
        expect(text(page.get(".report-card__footer"))).toBe(
            "Click a part to zoom in, and the middle to zoom out. The rings go from domain to phylum, family and species.");
        const fills = page.findAll(".arc").map(arc => (arc.element as SVGElement).style.fill);
        expect(fills).toEqual(expect.arrayContaining([styles["--ui-more"], styles["--ui-less"]]));

        // All ranks are there from the start, with as much of their names as fits
        const labels = () => page.findAll("svg text").map(label => label.text());
        expect(page.findAll(".arc.toHide")).toHaveLength(0);
        expect(labels()).toEqual(expect.arrayContaining(["All", "Bacteria", "Lachnospi…", "B. obeum"]));

        // The rings are wider when the user zooms in
        await page.findAll(".arc").find(({ element }) => arcName(element) === "Lachnospiraceae")!.trigger("click");
        await vi.waitFor(() => expect(labels()).toContain("Lachnospiraceae"));
    });

    it("shows more of a name in a sunburst after zooming in, also when the colours change", async () => {
        vi.stubGlobal("OffscreenCanvas", undefined);
        Object.assign(SVGElement.prototype, { getComputedTextLength: () => 50 });
        const { page } = await mountComponent(AllOrganismsCard, { tree: tree() });
        await choose(page, "Sunburst");
        const labels = () => page.findAll(".sunburst text").map(text);
        await vi.waitFor(() => expect(labels()).toContain("Bacteria"));
        expect(labels()).not.toContain("Lachnospiraceae");

        const place = labels().findIndex(label => label.startsWith("Lachno"));
        await page.findAll(".arc")[place].trigger("click");
        await vi.waitFor(() => expect(labels()).toContain("Lachnospiraceae"), 3000);

        await choose(page, "Branches");
        await flushPromises();
        expect(labels()).toContain("Lachnospiraceae");
    });
});
