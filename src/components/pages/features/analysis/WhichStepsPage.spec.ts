// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import { segments } from "../../../../../tests/unit/mountComponent";
import type { Page } from "../../../../../tests/unit/mountComponent";
import {
    BACTEROIDACEAE, click, fakeNames, HALLII, LACHNO, openReport, peptides, PRAUSNITZII, studyOf, text
} from "../../../../../tests/unit/studyReport";
import useOntologyStore from "@/store/OntologyStore";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import WhichStepsPage from "./WhichStepsPage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

/** There is no layout, and a picture without a width has no room for the steps. */
let width = 740;
vi.stubGlobal("ResizeObserver", class {
    constructor(private readonly callback: (entries: unknown[]) => void) {}
    observe = (target: Element) => this.callback([{ target, contentRect: { width, height: 600 } }]);
    unobserve = () => undefined;
    disconnect = () => undefined;
});

const EQUAL = [100, 101, 99, 100, 99, 101], MORE = [20, 21, 19, 200, 210, 190], LESS = [200, 210, 190, 20, 21, 19];
const SUGARS = ["EC:9.9.9.1", "EC:9.9.9.2", "EC:9.9.9.3"], ENERGY = ["EC:8.8.8.1", "EC:8.8.8.2", "EC:8.8.8.3"];
const VITAMINS = ["EC:7.7.7.1", "EC:7.7.7.2", "EC:7.7.7.3"];
/** Two sugar enzymes change in the first family, and one of them also in the other one. The others do not change. */
const study = () => studyOf(
    peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, EQUAL),
    peptides(6, PRAUSNITZII, MORE, SUGARS[0]), peptides(6, PRAUSNITZII, MORE, SUGARS[1]),
    peptides(5, HALLII, LESS, SUGARS[1]), peptides(5, LACHNO, EQUAL, SUGARS[2]),
    ...ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme)),
    ...VITAMINS.map(enzyme => peptides(1, HALLII, EQUAL, enzyme))
);

const answer = (page: Page) => text(page.get(".study-page__answer"));
const steps = (page: Page) => page.findAll(".step-button").map(text).sort();
const chosen = (page: Page) => page.get(".chosen-card");
const footer = (page: Page) => text(page.get(".report-card__footer"));
const choosePathway = async (page: Page, name: string) => {
    await page.get("[aria-haspopup=listbox]").trigger("click");
    await page.findAll("[role=option]").find(option => option.text() === name)!.trigger("click");
    await flushPromises();
};
const loadMap = async (page: Page) => {
    const image = page.get(".kegg-map img");
    Object.defineProperties(image.element, { naturalWidth: { value: 90 }, naturalHeight: { value: 120 } });
    await image.trigger("load");
    await flushPromises();
};

describe("WhichStepsPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        width = 740;
        resetFakes();
        fakeNames({ "EC:9.9.9.1": "syrup maker", "EC:9.9.9.2": "caramel maker", "EC:8.8.8.2": "acid burner" });
    });

    it("draws the pathway with the most to see", async () => {
        const page = await openReport(WhichStepsPage, study());

        expect(answer(page)).toMatch(/^Sugar for later: .* of the protein of all microbes, clearly more\. 2 of its 3 steps change clearly\.$/);
        expect(page.find(".study-page__answer .change-mark--more").exists()).toBe(true);
        expect(steps(page)).toEqual([
            expect.stringMatching(/^9\.9\.9\.1 ?Oscillospiraceae ?syrup maker/),
            // More in one family, and less in the other one
            expect.stringMatching(/^9\.9\.9\.2 ?1 ?1 ?caramel maker/),
            expect.stringMatching(/^9\.9\.9\.3 ?9\.9\.9\.3 ?\d/)
        ]);
        expect(page.findAll(".pathway-picture__substance").map(text).sort())
            .toEqual(["Caramel", "Paste", "Starch", "Sugar", "Syrup"]);
        expect(page.get(".pathway-picture__unseen").text()).toBe("5.5.5.5");
        expect(text(page.get(".steps-card__legend"))).toContain("a step that we did not see");
        expect(footer(page)).toBe("The longer the bar, the more protein. These are all 3 steps that we saw.");
    });

    it("gives a bar the colours of the species, and grey for what is unknown", async () => {
        const page = await openReport(WhichStepsPage, study());
        const bars = (enzyme: string) => page.findAll(".step-button").find(step => step.text().startsWith(enzyme))!
            .findAll(".step-bars__bar").map(bar => bar.findAll("span").map(part => /--ui-taxon-\w+/.exec(part.attributes("style")!)![0]));

        expect(bars("9.9.9.2")).toEqual([["--ui-taxon-1", "--ui-taxon-2"], ["--ui-taxon-1", "--ui-taxon-2"]]);
        expect(bars("9.9.9.3")).toEqual([["--ui-taxon-other"], ["--ui-taxon-other"]]);
        const legend = () => page.findAll(".steps-card__legend li").slice(0, 3).map(text);
        expect(legend()).toEqual(["A. hallii", "F. prausnitzii", "other or unknown"]);

        await click(page, "Families");
        expect(bars("9.9.9.3")).toEqual([["--ui-taxon-1"], ["--ui-taxon-1"]]);
        expect(legend()).toEqual(["Lachnospiraceae", "Oscillospiraceae", "Upper bar: Healthy. Lower bar: Ill."]);
    });

    it("tells more about the largest clear step, and then about the one that the user chooses", async () => {
        const page = await openReport(WhichStepsPage, study());
        const pressed = () => page.findAll(".step-button[aria-pressed=true]").map(step => step.text().slice(0, 7));

        expect(chosen(page).get(".ui-label").text()).toBe("Step 9.9.9.2");
        expect(pressed()).toEqual(["9.9.9.2"]);
        expect(text(chosen(page))).toContain("Syrup ↔ Caramel");
        expect(text(chosen(page))).toContain("If the real difference were 1.2 times");
        expect(text(chosen(page))).not.toContain("The picture shows this enzyme once");
        expect(chosen(page).findAll(".step-families li").map(text)).toEqual([
            expect.stringMatching(/^Oscillospiraceae ?.* 10 times more, clear$|^Oscillospiraceae ?.* times more, clear$/),
            expect.stringMatching(/^Lachnospiraceae ?.* times less, clear$/)
        ]);

        await page.findAll(".step-button").find(step => step.text().startsWith("9.9.9.3"))!.trigger("click");
        expect(pressed()).toEqual(["9.9.9.3"]);
        expect(chosen(page).get("h2").text()).toBe("9.9.9.3");
        expect(chosen(page).findAll(".step-card__conversion").map(text)).toEqual(["Paste → Starch", "Water → Toffee"]);
        expect(text(chosen(page))).toContain("The picture shows this enzyme once");
        expect(chosen(page).findAll(".share-list li").map(text)).toEqual([expect.stringMatching(/^Unknown species/)]);
        expect(text(chosen(page))).toContain("measured with 5 peptides");
    });

    it("starts with a step that changes clearly, also when another one is larger", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(150, PRAUSNITZII, EQUAL), peptides(5, PRAUSNITZII, MORE, SUGARS[0]),
            peptides(5, PRAUSNITZII, EQUAL, SUGARS[1]), peptides(30, PRAUSNITZII, EQUAL, SUGARS[2])
        ));
        const step = () => chosen(page).get(".ui-label").text();
        expect(step()).toBe("Step 9.9.9.1");

        // Also from a box on the map with both enzymes
        await page.findAll(".step-button").find(step => step.text().startsWith("9.9.9.3"))!.trigger("click");
        expect(step()).toBe("Step 9.9.9.3");
        await click(page, "KEGG map");
        await loadMap(page);
        await page.findAll(".kegg-map svg g.cursor-events")[3].trigger("click");
        expect(step()).toBe("Step 9.9.9.1");
    });

    it("can show the p-values of the families", async () => {
        const page = await openReport(WhichStepsPage, study());
        expect(text(chosen(page))).not.toContain("Typical peptide");

        await click(page, "Show p-values");
        expect(text(chosen(page))).toMatch(/Typical peptide .* times more, p . 0\.\d+, corrected p . 0\.\d+/);
        expect(text(chosen(page))).toMatch(/We tested \d+ enzymes in the families at once/);
        await click(page, "Hide p-values");
        expect(text(chosen(page))).not.toContain("Typical peptide");
    });

    it("shows the map of KEGG on request, and when a drawing would miss too much", async () => {
        const page = await openReport(WhichStepsPage, study());
        await click(page, "KEGG map");
        expect(page.find(".pathway-picture").exists()).toBe(false);
        expect(page.get(".kegg-map img").attributes("src")).toContain("data:image/gif");
        expect(footer(page)).toBe("Scroll to zoom, and drag to move the map.");

        await click(page, "Drawn");
        await choosePathway(page, "Vitamins");
        expect(answer(page)).toMatch(/^Vitamins: .*, not clearly different\. None of its 1 steps? changes clearly\.$/);
        expect(page.find(".pathway-picture").exists()).toBe(false);
        expect(footer(page)).toBe("Scroll to zoom, and drag to move the map. KEGG gives too few of these enzymes a place "
            + "between two substances, so this is its own map. Not in the picture, because KEGG gives them no place: "
            + "7.7.7.2 (7.7.7.2) and 7.7.7.3 (7.7.7.3).");
        expect(segments(page).map(([title]) => title)).not.toContain("Drawn");
    });

    it("colours the map, and tells about the enzyme of a box", async () => {
        const page = await openReport(WhichStepsPage, study());
        await choosePathway(page, "Vitamins");
        await loadMap(page);

        const boxes = page.findAll(".kegg-map svg g.cursor-events");
        expect(boxes.map(box => box.get("rect").attributes("fill")))
            .toEqual(["var(--ui-border-strong)", "var(--ui-border-strong)", "transparent", "var(--ui-more)"]);
        await boxes[1].trigger("click");
        expect(chosen(page).get(".ui-label").text()).toBe("Step 7.7.7.2");
        // Nothing is known about an enzyme that was not seen
        await boxes[2].trigger("click");
        expect(chosen(page).get(".ui-label").text()).toBe("Step 7.7.7.2");
    });

    it("names the enzymes without a place in the picture", async () => {
        const page = await openReport(WhichStepsPage, study());
        await choosePathway(page, "Energy from food");

        expect(steps(page)).toHaveLength(2);
        expect(page.get(".steps-card__legend li").text()).toBe("A. hallii");
        expect(page.findAll(".steps-card__legend li").map(text)).not.toContain("F. prausnitzii");
        expect(chosen(page).get(".ui-label").text()).toContain("Step 8.8.8.");
        expect(footer(page)).toContain("Not in the picture, because KEGG gives it no place: acid burner (8.8.8.2).");
    });

    it("starts with a pathway of the metabolism in which most steps change", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(200, PRAUSNITZII, EQUAL), peptides(200, HALLII, EQUAL),
            // All steps change, but this is no metabolism
            ...[1, 2, 3].map(i => peptides(5, PRAUSNITZII, MORE, `EC:4.4.4.${i}`)),
            // All steps change, but not the pathway as a whole
            ...VITAMINS.flatMap(enzyme => [peptides(5, PRAUSNITZII, MORE, enzyme), peptides(5, HALLII, LESS, enzyme)]),
            // The largest one, in which one step changes
            peptides(12, PRAUSNITZII, MORE, SUGARS[0]), peptides(5, PRAUSNITZII, EQUAL, SUGARS[1]),
            peptides(5, PRAUSNITZII, EQUAL, SUGARS[2]),
            peptides(5, PRAUSNITZII, MORE, ENERGY[0]), peptides(5, PRAUSNITZII, EQUAL, ENERGY[1]),
            peptides(5, PRAUSNITZII, MORE, ENERGY[2])
        ));
        expect(answer(page)).toMatch(/^Energy from food: .* clearly more\. 2 of its 2 steps change clearly\.$/);

        await choosePathway(page, "Sugar for later, more");
        expect(answer(page)).toMatch(/ 1 of its 3 steps changes clearly\.$/);
    });

    it("shows all steps on request, and forgets that with the next pathway", async () => {
        width = 400;
        const page = await openReport(WhichStepsPage, study());
        await choosePathway(page, "More vitamins");
        expect(steps(page)).toHaveLength(2);
        expect(footer(page)).toContain("These are 2 of the 3 steps that we saw.");

        await click(page, "All 3 steps");
        expect(steps(page)).toHaveLength(3);
        expect(footer(page)).toContain("These are all 3 steps that we saw. Scroll to the right to see the rest.");
        const first = chosen(page).get(".ui-label").text();
        await page.findAll(".step-button").find(step => !`Step ${step.text()}`.startsWith(first))!.trigger("click");
        expect(chosen(page).get(".ui-label").text()).not.toBe(first);

        await choosePathway(page, "Vitamins");
        await choosePathway(page, "More vitamins");
        expect(steps(page)).toHaveLength(2);
        expect(chosen(page).get(".ui-label").text()).toBe(first);
    });

    it("waits for the names of the enzymes", async () => {
        let open = () => {};
        vi.mocked(useOntologyStore().updateEcOntology).mockReturnValue(new Promise(resolve => open = resolve));
        const page = await openReport(WhichStepsPage, study());
        expect(page.find("[aria-label='Loading the steps']").exists()).toBe(true);
        expect(page.find(".chosen-card").exists()).toBe(false);

        open();
        await flushPromises();
        expect(page.find(".chosen-card").exists()).toBe(true);
    });

    it("lists the pathways that change clearly first", async () => {
        const page = await openReport(WhichStepsPage, study());
        await page.get("[aria-haspopup=listbox]").trigger("click");

        expect(page.findAll(".ui-menu__heading, [role=option]").map(text)).toEqual([
            "Clearly changed", "Sugar for later, more", "No clear change", "Energy from food", "Vitamins", "More vitamins"
        ]);
    });

    it("can load the steps again, and choose another pathway", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        vi.spyOn(usePathwayPilotMappingStore(), "getSteps").mockRejectedValueOnce(new Error("No network"));
        const page = await openReport(WhichStepsPage, study());

        expect(page.get("[role=alert]").text()).toContain("The steps of this pathway could not be loaded.");
        expect(page.find(".chosen-card").exists()).toBe(false);
        await click(page, "Try again");
        expect(page.find("[role=alert]").exists()).toBe(false);
        expect(steps(page)).toHaveLength(3);
        expect(warn).toHaveBeenCalledOnce();
    });

    it("has only families when no species is known", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(60, BACTEROIDACEAE, EQUAL), ...SUGARS.map(enzyme => peptides(5, BACTEROIDACEAE, MORE, enzyme))
        ));
        expect(page.findAll(".report-card__actions button").map(text)).toEqual(["Sugar for later, more", "Drawn", "KEGG map"]);
        expect(chosen(page).findAll(".share-list li").map(text)).toEqual([expect.stringMatching(/^Bacteroidaceae/)]);
    });

    it("has nothing to draw when the groups are too small, or without pathways", async () => {
        const small = await openReport(WhichStepsPage, study(), 2);
        expect(answer(small)).toContain("The groups are too small to tell which changes are clear.");
        expect(small.find(".report-card").exists()).toBe(false);
    });

    it("says so when there are too few enzymes", async () => {
        const page = await openReport(WhichStepsPage, studyOf(peptides(60, HALLII, EQUAL)));
        expect(answer(page)).toBe("There are too few enzymes to tell anything about a pathway.");
        expect(page.find(".study-page__sure").exists()).toBe(false);
    });
});
