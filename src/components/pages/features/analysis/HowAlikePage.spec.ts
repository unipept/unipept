// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import { facts, type Page, toggleDetails } from "../../../../../tests/unit/mountComponent";
import {
    click, fakeNames, HALLII, HUMAN, openReport, peptides, PRAUSNITZII, studyOf, text
} from "../../../../../tests/unit/studyReport";
import HowAlikePage from "./HowAlikePage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const EQUAL = [50, 50, 50, 50, 50, 50];
const SUGARS = ["EC:9.9.9.1", "EC:9.9.9.2", "EC:9.9.9.3"], ENERGY = ["EC:8.8.8.1", "EC:8.8.8.2", "EC:8.8.8.3"];
/** The species change from half and half to one and three. All samples have as much of both pathways. */
const study = () => studyOf(
    peptides(1, PRAUSNITZII, [35, 40, 45, 10, 15, 20]), peptides(1, HALLII, [65, 60, 55, 90, 85, 80]),
    ...SUGARS.map(enzyme => peptides(1, PRAUSNITZII, [10, 10, 10, 10, 10, 10], enzyme)),
    ...ENERGY.map(enzyme => peptides(1, PRAUSNITZII, [10, 10, 10, 10, 10, 10], enzyme))
);

const answer = (page: Page) => text(page.get(".study-page__answer"));
const lanes = (page: Page) => page.findAll(".pair-lanes [role=img]").map(lane => lane.attributes("aria-label"));
const cells = (page: Page) => page.findAll("tbody tr").map(row => row.findAll("td").map(text));

describe("HowAlikePage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        resetFakes();
        fakeNames();
    });

    it("compares the samples of the same group with those of different groups", async () => {
        const page = await openReport(HowAlikePage, study());

        expect(answer(page))
            .toBe("The groups differ more than the samples within a group in species, but in pathways this can be chance.");
        expect(facts(page)).toEqual([
            "Difference in species: 16% between the groups, 3.1% within a group",
            "Difference in pathways: 0% between the groups, 0% within a group"
        ]);
        expect(lanes(page))
            .toEqual(["Same group: 6 pairs, middle value 3.1%", "Different groups: 9 pairs, middle value 16%"]);
        expect(page.findAll(".pair-lanes__axis span").map(text)).toEqual(["0%", "25%", "50%"]);
        expect(text(page.get(".study-page__sure"))).toContain("whether the groups differ, not how");
    });

    it("places a dot for every pair, and moves those that would cover each other", async () => {
        const page = await openReport(HowAlikePage, study());

        const dots = page.get(".pair-lanes [role=img]").findAll(".pair-lanes__dot");
        expect(dots.map(dot => dot.attributes("title"))).toContain("Healthy 1 (Healthy) and Healthy 3 (Healthy): 6.3% different");
        // Four pairs differ as much, and two pairs differ twice as much
        const places = dots.map(dot => (dot.element as HTMLElement).style).map(({ left, marginTop }) => [left, marginTop]);
        expect(new Set(places.map(([left]) => Math.round(parseFloat(left)))).size).toBe(2);
        expect(new Set(places.map(String)).size).toBe(6);
        // At 6% of a scale that ends at 50%
        expect(Math.max(...places.map(([left]) => parseFloat(left)))).toBeCloseTo(100 * 0.0625 / 0.5, 5);
        expect(places.map(([, top]) => parseFloat(top)).sort((a, b) => a - b)).toEqual([-18, -9, -9, 0, 0, 9]);
        expect(page.find(".pair-lanes__lane--dense").exists()).toBe(false);
    });

    it("keeps all dots within their lane", async () => {
        const page = await openReport(HowAlikePage, studyOf(peptides(5, HALLII, EQUAL)));

        const heights = page.findAll(".pair-lanes [role=img]")[1].findAll(".pair-lanes__dot")
            .map(dot => parseFloat((dot.element as HTMLElement).style.marginTop));
        expect(new Set(heights).size).toBe(9);
        expect([Math.min(...heights), Math.max(...heights)]).toEqual([-20, 20]);
        // There is only room for them when they cover each other
        expect(page.findAll(".pair-lanes [role=img]")[1].classes("pair-lanes__lane--dense")).toBe(true);
    });

    it("explains the part that is between the groups", async () => {
        const page = await openReport(HowAlikePage, study());

        const card = page.get("#explained").element.closest("section")!;
        const parts = () => [...card.querySelectorAll("li")].map(part => part.textContent!.trim());
        expect(parts()).toEqual(["90% between the groups", "10% between samples of the same group"]);
        expect(card.textContent).not.toContain("Can it be chance?");

        await toggleDetails(page, "the effect of the groups");
        expect(text(page.get(".detail-columns"))).toContain("Can it be chance?Probably not"
            + "Groups that do not matter give this inabout 1 of 280 studiesp-value0.0036");
        expect(card.textContent).toContain("With three samples in each group there are only 10 ways");

        await toggleDetails(page, "the effect of the groups");
        expect(card.textContent).not.toContain("Can it be chance?");
    });

    it("shows every pair, darker when it is more different", async () => {
        const page = await openReport(HowAlikePage, study());

        expect(page.findAll("thead th").map(text))
            .toEqual(["Healthy 1", "Healthy 2", "Healthy 3", "Ill 1", "Ill 2", "Ill 3"]);
        expect(page.findAll("thead .group-mark").map(mark => mark.classes("group-mark--second")))
            .toEqual([false, false, false, true, true, true]);
        expect(cells(page)[0]).toEqual(["", "3.1%", "6.3%", "16%", "13%", "9.4%"]);
        // The same in both directions
        const all = cells(page);
        expect(all[0].map((_, i) => all.map(row => row[i]))).toEqual(all);
        const partOf = (title: string) => page.get<HTMLElement>(`[title="${title}"]`).element.style.getPropertyValue("--part");
        expect(partOf("Healthy 3 (Healthy) and Ill 1 (Ill)")).toBe("80%");
        expect(parseInt(partOf("Healthy 1 (Healthy) and Healthy 2 (Healthy)"))).toBeLessThan(20);
    });

    it("has a compact table for many samples, with the numbers behind its colours", async () => {
        const amounts = Array.from({ length: 14 }, (_, i) => 20 + i);
        const page = await openReport(HowAlikePage, studyOf(
            peptides(1, PRAUSNITZII, amounts), peptides(1, HALLII, amounts.map(amount => 100 - amount))
        ), 7);
        const card = page.findAll(".report-card").find(element => element.find("#every-pair").exists())!;

        expect(card.get(".card-legend").findAll("li").map(text)).toEqual(["Healthy", "Ill", "0% 13%"]);
        const cells = card.findAll(".pair-table__cell");
        expect(cells.every(cell => cell.find(".d-sr-only").exists())).toBe(true);
        // The first and the last sample
        await cells[12].trigger("mouseenter");
        expect(page.findAll(".v-tooltip .v-overlay__content").filter(tooltip => tooltip.isVisible()).map(text))
            .toEqual(["Healthy 1 (Healthy) and Ill 7 (Ill): 13%"]);
    });

    it("compares by pathways too, on the whole page", async () => {
        const page = await openReport(HowAlikePage, study());

        await click(page, "By pathways");
        await vi.waitFor(() => expect(cells(page)[0]).toEqual(["", "0%", "0%", "0%", "0%", "0%"]));
        // The answer is about both
        expect(answer(page)).toContain("in species, but in pathways this can be chance.");
        expect(facts(page)).toHaveLength(2);
        await toggleDetails(page, "the effect of the groups");
        expect(page.text()).toContain("We compare the pathways of all 6 samples.");
        expect(page.text()).toContain("0% between the groups");
        expect(page.get<HTMLElement>(".pair-table__cell").element.style.getPropertyValue("--part")).toBe("0%");
    });

    it("compares by pathways when no species or family is known", async () => {
        const page = await openReport(HowAlikePage, studyOf(
            SUGARS.flatMap(enzyme => peptides(1, HALLII, EQUAL, enzyme)).map(peptide => ({ ...peptide, species: [], family: 0 }))
        ));

        expect(facts(page)[0]).toBe("Difference in pathways: 0% between the groups, 0% within a group");
        expect(page.findAll("button").map(text)).not.toContain("By species");
    });

    it("has no choice without the pathways", async () => {
        pathwayPilot.failing = true;
        const page = await openReport(HowAlikePage, study());

        expect(page.text()).toContain("The pathways could not be loaded");
        expect(answer(page)).toBe("The groups differ more than the samples within a group in species.");
        expect(facts(page)).toEqual(["Difference in species: 16% between the groups, 3.1% within a group"]);
        expect(page.findAll("button").map(text)).not.toContain("By pathways");
    });

    it("counts the ways when there are enough samples", async () => {
        const page = await openReport(HowAlikePage, studyOf(
            peptides(1, PRAUSNITZII, [35, 40, 45, 50, 10, 15, 20, 25]), peptides(1, HALLII, [65, 60, 55, 50, 90, 85, 80, 75])
        ), 4);

        await toggleDetails(page, "the effect of the groups");
        expect(text(page.get(".detail-columns"))).toContain("Then we divide the samples in two groups in all 35 possible "
            + "ways, and count how often these groups differ as much as the real ones.");
        expect(text(page.get(".detail-columns"))).toContain("Groups that do not matter explain about 14% on average.");
        expect(text(page.get(".detail-columns"))).not.toContain("smaller group");
        expect(text(page.get(".detail-columns"))).toContain("p-value0.029");
    });

    it("tries random ways when there are too many", async () => {
        const page = await openReport(HowAlikePage, studyOf(
            peptides(1, PRAUSNITZII, Array.from({ length: 20 }, (_, i) => 20 + i)),
            peptides(1, HALLII, Array.from({ length: 20 }, (_, i) => 80 - i))
        ), 10);

        await toggleDetails(page, "the effect of the groups");
        expect(text(page.get(".detail-columns"))).toMatch(/two groups in 9.999 random ways/);
    });

    it("has nothing to test when all samples are the same", async () => {
        const page = await openReport(HowAlikePage, studyOf(peptides(5, HALLII, EQUAL)));

        await toggleDetails(page, "the effect of the groups");
        expect(text(page.get(".detail-columns"))).toContain("They are all the same, so there is nothing to test.");
        expect(text(page.get(".detail-columns"))).not.toContain("With three samples");
    });

    it("tells about the form of the test when the groups are not equally large", async () => {
        const page = await openReport(HowAlikePage, studyOf(
            peptides(1, PRAUSNITZII, [35, 40, 45, 10, 15, 20, 25]), peptides(1, HALLII, [65, 60, 55, 90, 85, 80, 75])
        ), 3, 4);

        await toggleDetails(page, "the effect of the groups");
        expect(text(page.get(".detail-columns")))
            .toContain("in a form that also holds when the smaller group varies more");
    });

    it("shows the pairs without a test when a group has fewer than three samples", async () => {
        const page = await openReport(HowAlikePage, study(), 2);

        expect(answer(page)).toContain("three samples");
        expect(page.findAll(".report-card h2").map(text)).toEqual(["Differences", "All pairs"]);
        expect(page.find(".study-page__sure").exists()).toBe(false);
    });

    it("has no pairs within a group when each has one sample", async () => {
        const page = await openReport(HowAlikePage, study(), 1);

        expect(answer(page)).toContain("three samples");
        expect(page.find(".report-card").exists()).toBe(false);
    });

    it("says so when there are no microbes", async () => {
        const page = await openReport(HowAlikePage, studyOf(peptides(5, HUMAN, EQUAL)));

        expect(answer(page)).toBe("We know too few of the microbes to compare the samples.");
        expect(page.find(".report-card").exists()).toBe(false);
        expect(page.text()).not.toContain("How sure is this?");
    });
});
