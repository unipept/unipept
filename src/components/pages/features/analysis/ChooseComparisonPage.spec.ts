// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { calls, resetFakes } from "../../../../../tests/unit/analysisFakes";
import { emptyStudy } from "../../../../../tests/unit/noOtherRanks";
import mountComponent, { chooseIn, focused, names, type Page } from "../../../../../tests/unit/mountComponent";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import type { Study } from "@/logic/processors/study/StudyAnalysis";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import ChooseComparisonPage from "./ChooseComparisonPage.vue";

vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const router = createRouter({
    history: createMemoryHistory(),
    routes: [
        { path: "/", component: {} },
        { path: "/single", name: "mpaSingle", component: {} },
        { path: "/overview", name: "mpaStudyOverview", component: {} },
        { path: "/question", name: "mpaStudyQuestion", component: {} }
    ]
});

const row = (...amounts: number[]) => Float64Array.from({ length: 10 }, (_, i) => amounts[i] ?? 0);
/** Two species of microbes in the first samples, one in a sample that no test compares, and a human. */
const study: Study = {
    ...emptyStudy(10),
    peptides: [{ sequence: "AALTER", species: [], family: 0, annotations: [], isAnimalOrPlant: false, amounts: row().fill(1) }],
    species: new Map([[817, row(5)], [820, row(0, 5)], [853, row(0, 0, 0, 0, 0, 0, 0, 0, 0, 5)], [9606, row(5)]]),
    families: new Map([[815, row(5, 5)], [9604, row(5)]]),
    animalsAndPlants: new Set([9606, 9604]),
    totals: row().fill(10),
    microbes: row().fill(5)
};
const comparison = {};

/** The page of a project with the given groups, each with its number of samples. */
const openPage = async (groups: Record<string, number>, settings = {}) => {
    const project = useProjectAnalysisStore();
    for (const [name, samples] of Object.entries(groups)) {
        const group = project.addGroup(name);
        for (let i = 1; i <= samples; i++) {
            project.addAnalysis(group, `${name} ${i}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG, ...settings });
        }
    }
    const { page } = await mountComponent(ChooseComparisonPage, {}, {}, [router]);
    return { page, project };
};
const report = (page: Page) => page.get(".report-start");
const button = (page: Page, name: string) => page.findAll("button").find(element =>
    (element.attributes("aria-label") ?? element.text()) === name)!;
const click = async (page: Page, name: string) => {
    await button(page, name).trigger("click");
    await flushPromises();
};
const answer = async (data: unknown) => {
    FakeWorker.started.at(-1)!.answer(data);
    await flushPromises();
};
const chosen = (page: Page) => ["First group", "Second group"].map(label =>
    page.findAll("[role=group]").find(group => group.attributes("aria-label") === label)!.get("[aria-haspopup=listbox]").text());
/** How many samples of each group take part. */
const counts = (page: Page) => names(page, ".group-choice__note");

describe("ChooseComparisonPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        resetFakes();
    });

    it("makes the report of two groups, and leads to it", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 4 });
        expect(counts(page)).toEqual(["3 samples", "4 samples"]);
        expect(report(page).text()).toContain("Enough samples for a test.");

        const make = button(page, "Make the report");
        (make.element as HTMLElement).focus();
        await click(page, "Make the report");
        await click(page, "Make the report");
        expect(report(page).text()).toContain("Starting the analysis");
        expect(make.attributes("aria-disabled")).toBe("true");
        expect(focused()).toBe("Make the report");
        await answer(study);
        expect(report(page).text()).toContain("Comparing the groups");
        // The second click starts nothing: one worker analyses the study, and one compares the groups
        expect(FakeWorker.started).toHaveLength(2);
        await answer(comparison);

        expect(focused()).toBe("What we found");
        expect(report(page).text().replace(/\s+/g, " ")).toContain("2 species and 1 family of microbes");
        expect(report(page).get("a").attributes("href")).toBe("/overview");
        expect(button(page, "Make the report")).toBeUndefined();
    });

    it("says that it waits for the server when there is no answer for a while", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 3 });
        const text = "No answer from the server yet";
        await click(page, "Make the report");
        vi.useFakeTimers();
        const progressOf = (done: number) =>
            FakeWorker.started.at(-1)!.answer({ progress: { step: "matches", number: 1, steps: 4, count: { done, total: 9 } } });

        progressOf(1);
        await vi.advanceTimersByTimeAsync(14_999);
        expect(report(page).text()).not.toContain(text);
        await vi.advanceTimersByTimeAsync(1);
        expect(report(page).text()).toContain(text);

        progressOf(2);
        await vi.advanceTimersByTimeAsync(0);
        expect(report(page).text()).not.toContain(text);

        // The calculation does not ask the server anything
        FakeWorker.started.at(-1)!.answer({ progress: { step: "calculation", number: 4, steps: 4 } });
        await vi.advanceTimersByTimeAsync(60_000);
        expect(report(page).text()).not.toContain(text);
        vi.useRealTimers();
    });

    it("shows how far the analysis is, without reading out every count", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 3 });
        const bar = () => page.get("[role=progressbar]");
        await click(page, "Make the report");
        expect(bar().attributes("aria-valuenow")).toBeUndefined();

        await answer({ progress: { step: "matches", number: 1, steps: 4, count: { done: 500, total: 12000 } } });
        const text = "Step 1 of 4: Looking up the peptides";
        const count = page.findAll("[aria-hidden=true]").find(element => element.text() === "500 of 12\u2009000 peptides");
        expect(report(page).text()).toContain(text);
        expect(count).toBeDefined();
        expect(bar().attributes()).toMatchObject({
            "aria-label": text, "aria-valuenow": "500", "aria-valuemax": "12000"
        });
        await answer({ progress: { step: "taxa", number: 3, steps: 4, count: { done: 0, total: 80 } } });
        expect(report(page).text()).toContain("Step 3 of 4: Looking up the taxa");
        expect(report(page).text()).toContain("0 of 80 taxa");

        await answer({ progress: { step: "calculation", number: 4, steps: 4 } });
        expect(report(page).text()).toContain("Step 4 of 4: Calculating the amounts");
        expect(report(page).text()).not.toContain("of 80 taxa");
        expect(bar().attributes("aria-valuenow")).toBeUndefined();
    });

    it("leads to the page for one question, before the report is made", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 3 });

        const link = page.findAll("a").find(element => element.text() === "First ask one question")!;
        expect(link.attributes("href")).toBe("/question");
        expect(FakeWorker.started).toHaveLength(0);
    });

    it("lets the user choose and swap the groups", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 3, Recovered: 3 });
        expect(chosen(page)).toEqual(["Healthy", "Ill"]);

        await chooseIn(page, "Second group", "Recovered");
        expect(chosen(page)).toEqual(["Healthy", "Recovered"]);
        await click(page, "Swap the two groups");
        expect(chosen(page)).toEqual(["Recovered", "Healthy"]);

        // A group cannot be on both sides
        await chooseIn(page, "First group", "Healthy");
        expect(chosen(page)).toEqual(["Healthy", "Recovered"]);
        await chooseIn(page, "Second group", "Healthy");
        expect(chosen(page)).toEqual(["Recovered", "Healthy"]);
    });

    it("tells which sample has no match, and shows no result for it", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 3 });

        expect(button(page, "Leave out samples, or combine them").attributes("aria-expanded")).toBe("false");
        await click(page, "Make the report");
        await answer({ ...study, peptides: [{ amounts: [1, 1, 1, 1, 0, 1] }] });
        expect(button(page, "Leave out samples, or combine them").attributes("aria-expanded")).toBe("true");

        expect(report(page).text()).toContain("Leave out Ill 2: none of their peptides has a match.");
        expect(report(page).text()).not.toContain("What we found");
        expect(button(page, "Make the report").attributes()).toHaveProperty("disabled");
    });

    it("leaves out the samples that are not checked, and needs three for a test", async () => {
        const { page } = await openPage({ Healthy: 3, Ill: 3 });
        const boxes = page.findAll<HTMLInputElement>("[role=group] input[type=checkbox]");
        expect(names(page, "[role=group] .v-checkbox")).toEqual(["Healthy 1", "Healthy 2", "Healthy 3", "Ill 1", "Ill 2", "Ill 3"]);

        await boxes[4].setValue(false);
        expect(report(page).text()).toContain("A group of 2 samples is too small for a test.");
        expect(counts(page)).toEqual(["3 samples", "2 of 3 samples"]);
        await click(page, "Make the report");
        await answer(study);
        await answer(comparison);
        expect(report(page).text()).toContain("What we found");
        expect(report(page).text()).toContain("A group of 2 samples is too small for a test.");

        await boxes[5].setValue(false);
        await boxes[4].setValue(true);
        expect(boxes[5].element.checked).toBe(false);
        await boxes[5].setValue(true);
        expect(report(page).text()).toContain("Enough samples for a test.");
        await click(page, "Make the report");
        await answer(comparison);
        expect(FakeWorker.started).toHaveLength(3);
        expect(report(page).text()).toContain("What we found");

        for (const box of boxes.slice(0, 3)) {
            await box.setValue(false);
        }
        expect(report(page).text()).toContain("Choose at least one sample in each group.");
    });

    it("counts the samples of the same person or culture as one", async () => {
        const { page } = await openPage({ Healthy: 4, Ill: 3 });
        const source = (sample: string) => `Person or culture of ${sample}`;
        const option = "Some samples come from the same person or culture";
        const box = (name: string) => page.findAll(".v-checkbox").find(element => element.text() === name)!.get("input");
        expect(page.text()).not.toContain("Give them the same number.");

        await box(option).setValue(true);
        expect(page.text()).toContain("Give them the same number.");
        await chooseIn(page, source("Healthy 1"), "Person or culture 1");
        await chooseIn(page, source("Healthy 2"), "Person or culture 1");
        expect(counts(page)[0]).toBe("4 samples, counted as 3");
        expect(report(page).text()).toContain("Enough samples for a test.");

        await chooseIn(page, source("Healthy 3"), "Person or culture 2");
        await chooseIn(page, source("Healthy 4"), "Person or culture 2");
        expect(counts(page)).toEqual(["4 samples, counted as 2", "3 samples"]);
        expect(report(page).text()).toContain("too small for a test.");

        await chooseIn(page, source("Healthy 4"), "On its own");
        expect(counts(page)[0]).toBe("4 samples, counted as 3");
        // A sample that is left out counts for nobody
        await box("Healthy 1").setValue(false);
        expect(counts(page)[0]).toBe("3 of 4 samples");
        expect(button(page, `${source("Healthy 1")}, Person or culture 1`)).toBeUndefined();

        await box(option).setValue(false);
        await box("Healthy 1").setValue(true);
        expect(counts(page)[0]).toBe("4 samples");
    });

    it("tells what went wrong, and tries again", async () => {
        vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
        const { page } = await openPage({ Healthy: 3, Ill: 3 });

        await click(page, "Make the report");
        FakeWorker.started[0].fail("Request failed: 500");
        await flushPromises();
        expect(page.get("[role=alert]").text()).toContain("Request failed: 500");

        await click(page, "Make the report");
        expect(page.find("[role=alert]").exists()).toBe(false);
        expect(FakeWorker.started).toHaveLength(2);
    });

    it("offers to keep duplicates when the project filters them", async () => {
        const { page } = await openPage({ Healthy: 1, Ill: 1 }, { filter: true });
        expect(page.text()).toContain("This project filters duplicate peptides.");

        await click(page, "Make the report");
        expect(button(page, "Keep duplicates").attributes()).toHaveProperty("disabled");
        await answer(study);
        await answer(comparison);
        await click(page, "Keep duplicates");

        expect(document.activeElement?.className).toBe("choose-comparison__groups");
        expect(calls).toEqual(["import Healthy 1", "import Ill 1"]);
        expect(page.text()).not.toContain("This project filters duplicate peptides.");
        expect(button(page, "Keep duplicates")).toBeUndefined();
    });

    it("tells which settings it uses when the samples have different ones", async () => {
        const { page, project } = await openPage({ Healthy: 1, Ill: 1 });
        const note = "the settings of Healthy 1 for all samples";
        expect(page.text()).not.toContain(note);

        project.groups[1].analyses[0].updateConfig({ ...DEFAULT_ANALYSIS_CONFIG, equate: false });
        await flushPromises();

        expect(page.text().replace(/\s+/g, " ")).toContain(note);
    });

    it.each<{ groups: Record<string, number> }>([{ groups: {} }, { groups: { Healthy: 3 } }, { groups: { Healthy: 3, Empty: 0 } }])(
        "asks for a second group in a project with $groups", async ({ groups }) => {
            const { page } = await openPage(groups);

            expect(page.text()).toContain("A comparison needs two groups");
            expect(page.get("a").attributes("href")).toBe("/single");
        });
});
