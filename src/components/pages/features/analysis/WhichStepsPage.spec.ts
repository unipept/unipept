// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot, stepsOf } from "../../../../../tests/unit/fakePathwayPilot";
import { facts, segments } from "../../../../../tests/unit/mountComponent";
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
const chosen = (page: Page) => page.get("[aria-labelledby=step]");
/** The name and the number of the chosen step. */
const step = (page: Page) => text(chosen(page).get(".step-card__name"));
const stepAnswer = (page: Page) => text(chosen(page).get(".step-card__answer"));
/** The families of the chosen step with their species: the name, the part of all microbes and the part of the family. */
const makers = (page: Page) => chosen(page).findAll(".step-makers tbody tr").map(row => row.findAll("th, td").map(text));
const footer = (page: Page) => text(page.get(".report-card__footer"));
const chooseStep = (page: Page, number: string) =>
    page.findAll(".step-button").find(step => step.text().startsWith(number))!.trigger("click");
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

        expect(facts(page)).toEqual([
            expect.stringMatching(/^Sugar for later: [\d.]+% → [\d.]+%$/), "Steps that change: 2 of 3",
            expect.stringMatching(/^Largest part of it: syrup maker [\d.]+% → [\d.]+%$/)
        ]);
        expect(page.find(".study-facts .change-mark--more").exists()).toBe(true);
        expect(steps(page)).toEqual([
            expect.stringMatching(/^9\.9\.9\.1 ?Oscillospiraceae ?syrup maker/),
            // More in one family, and less in the other one
            expect.stringMatching(/^9\.9\.9\.2 ?1 more, 1 less ?caramel maker/),
            expect.stringMatching(/^9\.9\.9\.3 ?9\.9\.9\.3 ?\d/)
        ]);
        // The border has the colours of the marks on it
        const marks = (enzyme: string) => {
            const step = page.findAll(".step-button").find(button => button.text().startsWith(enzyme))!;
            return ["more", "less"].filter(way => step.classes(`step-button--${way}`))
                .concat(["more", "less"].filter(way => step.find(`.step-badge--${way}`).exists()));
        };
        expect(["9.9.9.1", "9.9.9.2", "9.9.9.3"].map(marks)).toEqual([["more", "more"], ["more", "less", "more", "less"], []]);
        expect(page.findAll(".pathway-picture__substance").map(text).sort())
            .toEqual(["Caramel", "Paste", "Starch", "Sugar", "Syrup"]);
        expect(page.get(".pathway-picture__unseen").text()).toBe("5.5.5.5, …");
        expect(page.get(".pathway-picture__unseen").attributes("title"))
            .toBe("5.5.5.5 or 5.5.5.6 is needed to go from here to there, but we did not see it.");
        expect(text(page.get(".card-legend"))).toContain("not in the samples");
        expect(footer(page)).toBe("These are all 3 steps that we saw.");
    });

    it("gives a bar the colours of the species, and grey for what is unknown", async () => {
        const page = await openReport(WhichStepsPage, study());
        const bars = (enzyme: string) => page.findAll(".step-button").find(step => step.text().startsWith(enzyme))!
            .findAll(".step-bars__bar").map(bar => bar.findAll("span").map(part => /--ui-taxon-\w+/.exec(part.attributes("style")!)![0]));

        expect(bars("9.9.9.2")).toEqual([["--ui-taxon-1", "--ui-taxon-2"], ["--ui-taxon-1", "--ui-taxon-2"]]);
        expect(bars("9.9.9.3")).toEqual([["--ui-taxon-other"], ["--ui-taxon-other"]]);
        const legend = () => page.findAll(".card-legend li").slice(0, 3).map(text);
        expect(legend()).toEqual(["A. hallii", "F. prausnitzii", "other or unknown"]);

        await click(page, "Families");
        expect(bars("9.9.9.3")).toEqual([["--ui-taxon-1"], ["--ui-taxon-1"]]);
        expect(legend()).toEqual(["Lachnospiraceae", "Oscillospiraceae", "clearly more"]);
    });

    it("tells more about the largest clear step, and then about the one that the user chooses", async () => {
        const page = await openReport(WhichStepsPage, study());
        const pressed = () => page.findAll(".step-button[aria-pressed=true]").map(step => step.text().slice(0, 7));

        // The other one is larger, but it changes less, because a family makes less of it
        expect(step(page)).toMatch(/\b9\.9\.9\.1$/);
        expect(pressed()).toEqual(["9.9.9.1"]);
        await chooseStep(page, "9.9.9.2");
        expect(text(chosen(page))).toContain("Syrup ↔ Caramel");
        expect(text(chosen(page))).toMatch(/of the protein of all microbes: .* times more\. .*Measured with 11 peptides\. We test whether it changes more than 1\.2 times\. .* Here it is [<\d]/);
        expect(text(chosen(page))).not.toContain("The picture shows this enzyme once");

        await chooseStep(page, "9.9.9.3");
        expect(pressed()).toEqual(["9.9.9.3"]);
        expect(step(page)).toBe("9.9.9.3");
        expect(chosen(page).findAll(".step-card__conversion").map(text)).toEqual(["Paste → Starch", "Water → Toffee"]);
        expect(text(chosen(page))).toContain("The picture shows this enzyme once");
        expect(makers(page).map(([name]) => name)).toEqual(["Lachnospiraceaespecies not known"]);
        expect(text(chosen(page))).toContain("Measured with 5 peptides");
    });

    it("starts with a step that changes clearly, also when another one is larger", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(150, PRAUSNITZII, EQUAL), peptides(5, PRAUSNITZII, MORE, SUGARS[0]),
            peptides(5, PRAUSNITZII, EQUAL, SUGARS[1]), peptides(30, PRAUSNITZII, EQUAL, SUGARS[2])
        ));
        expect(step(page)).toMatch(/\b9\.9\.9\.1$/);

        // Also from a box on the map with both enzymes
        await page.findAll(".step-button").find(step => step.text().startsWith("9.9.9.3"))!.trigger("click");
        expect(step(page)).toMatch(/\b9\.9\.9\.3$/);
        await click(page, "KEGG map");
        await loadMap(page);
        const outlined = () => page.findAll(".kegg-map svg g.cursor-events")
            .map(box => box.findAll("rect").at(-1)!.attributes("stroke") === "black");
        expect(outlined()).toEqual([false, false, false, true]);
        await page.findAll(".kegg-map svg g.cursor-events")[3].trigger("click");
        expect(step(page)).toMatch(/\b9\.9\.9\.1$/);
        expect(outlined()).toEqual([false, false, false, true]);
    });

    it("shows for every family how much it makes, and whether it makes more or less of it itself", async () => {
        const page = await openReport(WhichStepsPage, study());

        await chooseStep(page, "9.9.9.2");
        expect(makers(page)).toEqual([
            ["OscillospiraceaeF. prausnitzii", expect.stringMatching(/^[\d.]+% → [\d.]+%$/),
                expect.stringMatching(/^[\d.]+% → [\d.]+% ?.* times more, clear$/)],
            ["LachnospiraceaeA. hallii", expect.any(String), expect.stringMatching(/ times less, clear$/)]
        ]);

        await click(page, "Families");
        expect(makers(page).map(([name]) => name)).toEqual(["Oscillospiraceae", "Lachnospiraceae"]);
    });

    it("names two species of a family, with the families that change clearly first", async () => {
        const four = [PRAUSNITZII, 1, 2, 3].flatMap(species => peptides(3, PRAUSNITZII, EQUAL, SUGARS[0])
            .map(peptide => ({ ...peptide, species: [species] })));
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, EQUAL), ...four.map(peptide => [peptide]),
            peptides(5, HALLII, MORE, SUGARS[0]), ...SUGARS.slice(1).map(enzyme => peptides(5, HALLII, EQUAL, enzyme))
        ));

        const [clear, larger] = makers(page).map(([name]) => name);
        expect(clear).toBe("LachnospiraceaeA. hallii");
        expect(larger).toMatch(/^Oscillospiraceae.+and 2 others$/);
    });

    it("lets the user choose a step in the card too", async () => {
        const page = await openReport(WhichStepsPage, study());
        await chosen(page).get("[aria-haspopup=listbox]").trigger("click");
        expect(page.findAll(".ui-menu__heading, [role=option]").map(text)).toEqual([
            "Clearly changed", "syrup maker, 9.9.9.1", "caramel maker, 9.9.9.2", "No clear change", "9.9.9.3"
        ]);

        await page.findAll("[role=option]").at(-1)!.trigger("click");
        await flushPromises();
        expect(step(page)).toBe("9.9.9.3");
        expect(page.get(".step-button[aria-pressed=true]").text()).toMatch(/^9\.9\.9\.3/);
    });

    it("marks a step that changes clearly in all microbes together, and in no family", async () => {
        // Both families have too few peptides to test
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, EQUAL),
            peptides(3, PRAUSNITZII, MORE, SUGARS[0]), peptides(3, HALLII, MORE, SUGARS[0]),
            peptides(5, PRAUSNITZII, EQUAL, SUGARS[1]), peptides(5, HALLII, EQUAL, SUGARS[2])
        ));

        const grown = page.findAll(".step-button").find(step => step.text().startsWith("9.9.9.1"))!;
        expect(text(grown)).toContain("all microbes");
        expect(grown.classes("step-button--more")).toBe(true);
        expect(grown.classes("step-button--unsure")).toBe(false);
        expect(stepAnswer(page)).toBe("Yes, there is clearly more");
        expect(makers(page)[0].at(-1)).toBe("too little to test");
    });

    it("says so when a family changes too much itself to compare its enzymes", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(60, PRAUSNITZII, [2000, 2010, 1990, 2000, 1990, 2010]), peptides(60, HALLII, [100, 101, 99, 1000, 1010, 990]),
            ...SUGARS.map(enzyme => peptides(5, HALLII, [100, 101, 99, 1000, 1010, 990], enzyme))
        ));

        expect(makers(page)[0].at(-1)).toBe("not compared: the family itself changes too much");
    });

    it("gives a step that only seems to change an open mark", async () => {
        // Chance goes the other way in the second enzyme, so only both together change clearly
        const UNSURE = [[100, 300, 200, 300, 700, 510], [310, 100, 200, 710, 300, 500]];
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(150, PRAUSNITZII, EQUAL),
            ...UNSURE.map((amounts, i) => peptides(5, PRAUSNITZII, amounts, SUGARS[i])), peptides(5, PRAUSNITZII, EQUAL, SUGARS[2])
        ));

        const unsureSteps = page.findAll(".step-button--unsure");
        expect(unsureSteps.map(step => step.text().slice(0, 7)).sort()).toEqual(["9.9.9.1", "9.9.9.2"]);
        expect(unsureSteps[0].find(".step-badge--unsure").exists()).toBe(true);
        expect(stepAnswer(page)).toBe("It seems more, but that can be chance");
        expect(chosen(page).find(".step-card__answer .step-badge--unsure").exists()).toBe(true);
        expect(answer(page)).toBe("No step changes clearly on its own, but together they do.");
        expect(facts(page)[1]).toBe("Steps that change: 0 of 3");
        expect(text(page.get(".card-legend"))).toContain("seems to change, but can be chance");

        await click(page, "KEGG map");
        await loadMap(page);
        expect(page.findAll(".kegg-map svg g.cursor-events rect").map(box => box.attributes("fill")))
            .toContain("var(--ui-more-unsure)");
    });

    it("shows the map of KEGG on request, and when a drawing would miss too much", async () => {
        const page = await openReport(WhichStepsPage, study());
        await click(page, "KEGG map");
        expect(page.find(".pathway-picture").exists()).toBe(false);
        expect(page.get(".kegg-map img").attributes("src")).toContain("data:image/gif");
        expect(footer(page)).toBe("Scroll to zoom, and drag to move the map.");

        await click(page, "Drawn");
        await choosePathway(page, "Vitamins");
        expect(facts(page).slice(0, 2)).toEqual([expect.stringMatching(/^Vitamins: /), "Steps that change: 0 of 3"]);
        expect(page.find(".study-facts .change-mark").exists()).toBe(false);
        expect(page.find(".pathway-picture").exists()).toBe(false);
        expect(footer(page)).toBe("Scroll to zoom, and drag to move the map. KEGG gives too few of these enzymes a place "
            + "between two substances, so this is its own map.");
        expect(segments(page).map(([title]) => title)).not.toContain("Drawn");
    });

    it("says so when KEGG gives a substance no name", async () => {
        vi.spyOn(usePathwayPilotMappingStore(), "getSteps").mockResolvedValue(stepsOf("Water 9.9.9.1 -> ?1 + ?2", "?3 9.9.9.2 -> ?4"));
        const page = await openReport(WhichStepsPage, study());
        const does = async (enzyme: string) => {
            await page.findAll(".step-button").find(step => step.text().startsWith(enzyme))!.trigger("click");
            return text(chosen(page).get(".step-card section div"));
        };

        expect(page.findAll(".pathway-picture__substance").map(element => [element.text(), element.attributes("title")]))
            .toContainEqual(["", "KEGG gives this substance no name"]);
        expect(await does("9.9.9.1")).toBe("Water → unnamed substance + unnamed substance");
        expect(await does("9.9.9.2"))
            .toBe("KEGG shows its place in this pathway, but gives the substances around it no name.");
    });

    it("colours the map, and tells about the enzyme of a box", async () => {
        const page = await openReport(WhichStepsPage, study());
        await choosePathway(page, "Vitamins");
        await loadMap(page);

        const boxes = page.findAll(".kegg-map svg g.cursor-events");
        expect(boxes.map(box => box.get("rect").attributes("fill")))
            .toEqual(["var(--ui-border-strong)", "var(--ui-border-strong)", "transparent", "var(--ui-more)"]);
        await boxes[1].trigger("click");
        expect(step(page)).toMatch(/\b7\.7\.7\.2$/);
        expect(text(chosen(page))).toContain("KEGG gives this enzyme no place between two substances in this pathway.");
        // Nothing is known about an enzyme that was not seen
        await boxes[2].trigger("click");
        expect(step(page)).toMatch(/\b7\.7\.7\.2$/);
    });

    it("names the enzymes without a place in the picture", async () => {
        const page = await openReport(WhichStepsPage, study());
        await choosePathway(page, "Energy from food");

        expect(steps(page)).toHaveLength(2);
        expect(page.get(".card-legend li").text()).toBe("A. hallii");
        expect(page.findAll(".card-legend li").map(text)).not.toContain("F. prausnitzii");
        expect(step(page)).toContain("8.8.8.");
        expect(footer(page)).toContain("These are all 2 steps that we saw and that have a place in the picture. Not in the "
            + "picture, because KEGG gives it no place between two substances: acid burner (8.8.8.2).");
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
        expect(facts(page).slice(0, 2)).toEqual([expect.stringMatching(/^Energy from food: /), "Steps that change: 2 of 3"]);

        await choosePathway(page, "Sugar for later, more");
        expect(facts(page)[1]).toBe("Steps that change: 1 of 3");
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
        const first = step(page);
        await page.get(".step-button[aria-pressed=false]").trigger("click");
        expect(step(page)).not.toBe(first);

        await choosePathway(page, "Vitamins");
        await choosePathway(page, "More vitamins");
        expect(steps(page)).toHaveLength(2);
        expect(step(page)).toBe(first);
    });

    it("waits for the names of the enzymes", async () => {
        let open = () => {};
        vi.mocked(useOntologyStore().updateEcOntology).mockReturnValue(new Promise(resolve => open = resolve));
        const page = await openReport(WhichStepsPage, study());
        expect(page.find("[aria-label='Loading the steps']").exists()).toBe(true);
        expect(page.find("[aria-labelledby=step]").exists()).toBe(false);

        open();
        await flushPromises();
        expect(page.find("[aria-labelledby=step]").exists()).toBe(true);
    });

    it("also counts a clear step without a place in the picture", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, EQUAL),
            peptides(12, HALLII, MORE, ENERGY[1]), ...[0, 2].map(i => peptides(25, HALLII, EQUAL, ENERGY[i]))
        ));

        expect(facts(page).slice(0, 2)).toEqual([expect.stringMatching(/^Energy from food: /), "Steps that change: 1 of 3"]);
        expect(answer(page)).toBe("");
        expect(step(page)).toMatch(/\b8\.8\.8\.2$/);
    });

    it("keeps the steps of the last chosen pathway when those of another one arrive later", async () => {
        const page = await openReport(WhichStepsPage, study());
        const mapping = usePathwayPilotMappingStore();
        const late = await mapping.getSteps("map2");
        let arrive = () => {};
        vi.spyOn(mapping, "getSteps").mockReturnValueOnce(new Promise(resolve => arrive = () => resolve(late)));
        await choosePathway(page, "Energy from food");
        await choosePathway(page, "Sugar for later, more");
        arrive();
        await flushPromises();

        expect(steps(page).map(step => step.slice(0, 7))).toEqual(["9.9.9.1", "9.9.9.2", "9.9.9.3"]);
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
        expect(page.find("[aria-labelledby=step]").exists()).toBe(false);
        await click(page, "Try again");
        expect(page.find("[role=alert]").exists()).toBe(false);
        expect(steps(page)).toHaveLength(3);
        expect(warn).toHaveBeenCalledOnce();
    });

    it("has only families when no species is known", async () => {
        const page = await openReport(WhichStepsPage, studyOf(
            peptides(60, BACTEROIDACEAE, EQUAL), ...SUGARS.map(enzyme => peptides(5, BACTEROIDACEAE, MORE, enzyme))
        ));
        expect(page.findAll(".report-card__actions button").map(text)).toEqual([
            "Sugar for later, more", "Drawn", "KEGG map", "", "", expect.stringMatching(/, 9\.9\.9\.1$/), ""
        ]);
        expect(makers(page).map(([name]) => name)).toEqual(["Bacteroidaceae"]);
    });

    it("draws the largest pathway without a verdict when the groups are too small", async () => {
        const small = await openReport(WhichStepsPage, study(), 2);
        expect(answer(small)).toContain("The groups are too small to tell which changes are clear.");
        expect(facts(small)).toEqual(["Sugar for later: 11% → 14%"]);
        expect(small.find(".study-page__sure").exists()).toBe(false);
        expect(small.text()).toContain("The groups are too small to test");
        expect(makers(small)[0].at(-1)).toBe("the groups are too small to test");
    });

    it("says so when there are too few enzymes", async () => {
        const page = await openReport(WhichStepsPage, studyOf(peptides(60, HALLII, EQUAL)));
        expect(answer(page)).toBe("There are too few enzymes to tell anything about a pathway.");
        expect(page.find(".study-page__sure").exists()).toBe(false);
    });
});
