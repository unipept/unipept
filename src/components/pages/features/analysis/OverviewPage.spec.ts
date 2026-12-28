// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import type { Page } from "../../../../../tests/unit/mountComponent";
import {
    BACTEROIDACEAE, click, fakeNames, HALLII, HUMAN, openReport, peptides, PRAUSNITZII, studyOf, text
} from "../../../../../tests/unit/studyReport";
import useOntologyStore from "@/store/OntologyStore";
import OverviewPage from "./OverviewPage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const EQUAL = [100, 101, 99, 100, 99, 101], MORE = [100, 101, 99, 300, 299, 301], LESS = [300, 299, 301, 100, 99, 101];

const SUGARS = ["EC:9.9.9.1", "EC:9.9.9.2", "EC:9.9.9.3"], ENERGY = ["EC:8.8.8.1", "EC:8.8.8.2", "EC:8.8.8.3"];
/** The first species grows and makes more of all sugar enzymes. The second one shrinks, and nearly loses a protein. */
const study = () => studyOf(
    peptides(60, PRAUSNITZII, MORE), peptides(60, HALLII, LESS),
    ...SUGARS.map(enzyme => peptides(6, PRAUSNITZII, [20, 21, 19, 600, 610, 590], enzyme)),
    ...ENERGY.map(enzyme => peptides(5, HALLII, LESS, enzyme)),
    peptides(5, HALLII, [60, 61, 59, 2, 3, 1], "GO:0008861"),
    peptides(20, HUMAN, EQUAL)
);

const answer = (page: Page) => text(page.get(".study-page__answer"));
const card = (page: Page, title: string) =>
    page.findAll(".overview-card").find(element => element.get("h2").text() === title)!;
const cardAnswer = (page: Page, title: string) => text(card(page, title).get("p"));

describe("OverviewPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        resetFakes();
        fakeNames();
    });

    it("answers every question in one sentence, with a link to its page", async () => {
        const page = await openReport(OverviewPage, { ...study(), measured: study().totals.map(total => 2 * total) });

        expect(page.get("h1").text()).toBe("Healthy compared with Ill");
        expect(answer(page))
            .toBe("2 of the 2 pathways change clearly. F. prausnitzii gains most, from 22% to 79% of all microbes.");
        expect(page.get(".study-page__answer em").text()).toBe("F. prausnitzii");
        expect(page.findAll(".overview-card").map(one =>
            [text(one.get("h2")), text(one.get("p")), one.get("a").attributes("href")]
        )).toEqual([
            ["What changed?", "4 clear changes: 3 go up and 1 goes down.", "/mpa/result/study/changed"],
            ["Why did it change?", "2 pathways change clearly. In 1 of them, there are more or fewer of the microbes. In "
                + "the other one, it is both at once.", "/mpa/result/study/why"],
            ["Who does what?", "F. prausnitzii makes 100% of what was added. A. hallii made 100% of what was lost.",
                "/mpa/result/study/makers"],
            ["Which steps change?", "Sugar for later: 3 of its 3 steps change clearly.", "/mpa/result/study/steps"],
            ["Who is there?", "2 species and 2 families. F. prausnitzii gains most, A. hallii loses most.",
                "/mpa/result/study/who"],
            ["How alike are the samples?", "Samples of different groups differ 58%, samples of the same group 0%. That is "
                + "more than chance.", "/mpa/result/study/alike"]
        ]);
        expect(text(page.get(".overview-page__matches"))).toBe("We found a match for 50% of the peptides. Microbes make "
            + "94% of the protein in Healthy and 95% in Ill. The rest comes from animals and plants.");
        expect(page.get(".study-page__sure strong").text()).toBe("What does “clear” mean?");
        expect(page.get(".question-invitation a").attributes("href")).toBe("/mpa/result/study/question");
    });

    it("shows a small picture with every answer", async () => {
        const page = await openReport(OverviewPage, study());

        const cells = (title: string) =>
            card(page, title).findAll("tbody tr").map(row => row.findAll("th, td").map(text));
        expect(cells("What changed?")).toEqual([["Oscillospiraceae", "0", "3"], ["Lachnospiraceae", "1", "0"]]);
        expect(cells("Why did it change?")).toEqual([
            ["The same microbes make more or less", "", "0"], ["More or fewer of the microbes", "", "1"],
            ["Both at once", "", "1"], ["We cannot tell which is larger", "", "0"]
        ]);
        expect(card(page, "Why did it change?").findAll("[role=img]").map(marks => marks.attributes("aria-label")))
            .toEqual(["0 more, 0 less", "0 more, 1 less", "1 more, 0 less", "0 more, 0 less"]);
        expect(card(page, "Why did it change?").findAll(".change-mark").map(mark => mark.classes("change-mark--more")))
            .toEqual([false, true]);
        expect(cells("Who does what?").map(([name]) => name)).toEqual(["Sugar for later", "Energy from food"]);
        expect(card(page, "Who does what?").findAll("[role=img]").map(discs => discs.attributes("aria-label")))
            .toEqual(["1.2% → 30%, clear", "15% → 4.1%, clear"]);
        const pathway = card(page, "Which steps change?").get(".small-pathway");
        expect(pathway.findAll(".small-pathway__step--clear")).toHaveLength(3);
        expect(pathway.findAll(".small-pathway__more")).toHaveLength(3);
        // Two bars with one part for each of the steps
        expect(pathway.findAll("rect[fill]").map(bar => bar.attributes("fill"))).toEqual(Array(6).fill("var(--ui-taxon-1)"));
        // The upper bars are for the healthy people
        const [upper, lower] = pathway.findAll("rect[fill]").map(bar => Number(bar.attributes("width")));
        expect(lower).toBe(154);
        expect(upper / lower).toBeCloseTo(0.04, 2);
        expect(card(page, "Who is there?").findAll("[role=img]").map(bar => bar.attributes("aria-label"))).toEqual([
            "Healthy: Faecalibacterium prausnitzii 22%, Anaerobutyricum hallii 78%",
            "Ill: Faecalibacterium prausnitzii 79%, Anaerobutyricum hallii 21%"
        ]);
        expect(card(page, "Who is there?").findAll(".group-mark").map(mark => mark.classes("group-mark--second")))
            .toEqual([false, true]);
        expect(card(page, "Who is there?").findAll("li").map(text)).toEqual(["F. prausnitzii22% → 79%", "A. hallii78% → 21%"]);
        expect(card(page, "How alike are the samples?").findAll("[role=img]").map(lane => lane.attributes("aria-label")))
            .toEqual(["Same group: 6 pairs, middle value 0%", "Different groups: 9 pairs, middle value 58%"]);
    });

    it("counts one pathway, and waits for the names", async () => {
        const ontology = useOntologyStore();
        let open = () => {};
        vi.mocked(ontology.updateNcbiOntology).mockReturnValueOnce(Promise.resolve())
            .mockReturnValueOnce(new Promise(resolve => open = resolve));
        const page = await openReport(OverviewPage, studyOf(
            peptides(60, HALLII, EQUAL), ...ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme)),
            ...SUGARS.map(enzyme => peptides(6, HALLII, [20, 21, 19, 60, 61, 59], enzyme))
        ));
        expect(page.text()).not.toContain("Taxon");
        expect(card(page, "What changed?").find("table").exists()).toBe(false);

        open();
        await flushPromises();
        expect(answer(page)).toBe("1 of the 2 pathways changes clearly. No species changes clearly.");
    });

    it("says so when nothing changes clearly", async () => {
        const enzymes = ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme));
        const page = await openReport(OverviewPage, studyOf(peptides(60, HALLII, EQUAL), ...enzymes));

        expect(answer(page)).toBe("None of the 1 pathway changes clearly. No species changes clearly.");
        expect(cardAnswer(page, "What changed?")).toBe("No clear changes.");
        expect(cardAnswer(page, "Why did it change?")).toBe("No pathway changes clearly.");
        expect(cardAnswer(page, "Who is there?")).toBe("1 species and 1 family.");
        expect(cardAnswer(page, "How alike are the samples?"))
            .toBe("Samples of different groups differ 0%, samples of the same group 0%. That can be chance.");
        expect(text(page.get(".overview-page__matches"))).toBe("We found a match for 100% of the peptides. Microbes make "
            + "100% of the protein in Healthy and 100% in Ill.");
    });

    it("has no picture of a pathway of which most enzymes have no place", async () => {
        const enzymes = [1, 2, 3].map(i => peptides(5, HALLII, EQUAL, `EC:7.7.7.${i}`));
        const page = await openReport(OverviewPage, studyOf(peptides(60, HALLII, EQUAL), ...enzymes));

        expect(cardAnswer(page, "Which steps change?")).toBe("Vitamins: None of its 1 steps changes clearly.");
        expect(card(page, "Which steps change?").find("svg").exists()).toBe(false);
    });

    it("says so when no microbe is known", async () => {
        const page = await openReport(OverviewPage, studyOf(peptides(20, HUMAN, EQUAL)));

        expect(cardAnswer(page, "How alike are the samples?")).toBe("We know too few of the microbes.");
    });

    it("tells which family gains most when no species is known", async () => {
        const page = await openReport(OverviewPage, studyOf(
            peptides(60, BACTEROIDACEAE, MORE), peptides(60, HALLII, LESS).map(peptide => ({ ...peptide, species: [] }))
        ));

        expect(page.find(".study-page__answer em").exists()).toBe(false);
        expect(answer(page)).toBe("Bacteroidaceae gains most, from 25% to 75% of all microbes.");
        expect(cardAnswer(page, "Which steps change?")).toBe("There are too few enzymes.");
        expect(cardAnswer(page, "Who is there?"))
            .toBe("No species and 2 families. Bacteroidaceae gains most, Lachnospiraceae loses most.");
        expect(card(page, "Who is there?").find("li").exists()).toBe(false);
    });

    it("only shows who is there when the groups are too small", async () => {
        const page = await openReport(OverviewPage, study(), 2);

        expect(answer(page)).toBe("The groups are too small to tell which changes are clear. That needs at least three "
            + "samples in each group.");
        expect(cardAnswer(page, "What changed?")).toBe("This needs at least three samples in each group.");
        expect(cardAnswer(page, "Why did it change?")).toBe("This needs at least three samples in each group.");
        expect(cardAnswer(page, "Who is there?")).toBe("2 species and 2 families.");
        expect(page.findAll("table")).toHaveLength(0);
        expect(page.find(".question-invitation").exists()).toBe(false);
    });

    it("answers what it can when the pathways cannot be loaded, and can try again", async () => {
        vi.spyOn(console, "warn").mockImplementationOnce(() => undefined);
        pathwayPilot.failing = true;
        const page = await openReport(OverviewPage, study());

        expect(answer(page)).toBe("F. prausnitzii gains most, from 22% to 79% of all microbes.");
        expect(page.get(".ui-callout").text()).toContain("The pathways could not be loaded");
        expect(cardAnswer(page, "Why did it change?")).toBe("The pathways could not be loaded.");
        expect(cardAnswer(page, "Who does what?")).toBe("The pathways could not be loaded.");
        expect(cardAnswer(page, "Which steps change?")).toBe("The steps could not be loaded.");

        pathwayPilot.failing = false;
        await click(page, "Try again");
        expect(FakeWorker.started).toHaveLength(3);
    });
});
