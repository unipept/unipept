// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { facts } from "../../../../../tests/unit/mountComponent";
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
        expect(facts(page)).toEqual([
            "Pathways that change: 2", "Changes inside families: 4", "Protein from microbes: 94% → 95%",
            "Peptides with a match: 50%"
        ]);
        expect(page.findAll(".overview-card").map(one =>
            [text(one.get("h2")), text(one.get("p")), one.get("a").attributes("href")]
        )).toEqual([
            ["Who is there?", "F. prausnitzii gains most, A. hallii loses most.", "/mpa/result/study/who"],
            ["What changed?", "4 clear changes. Most go up.", "/mpa/result/study/changed"],
            ["Why did it change?", "2 pathways change clearly.", "/mpa/result/study/why"],
            ["Who does what?", "F. prausnitzii makes 100% of what was added. A. hallii made 100% of what was lost.",
                "/mpa/result/study/makers"],
            ["Which steps change?", "Sugar for later: 3 of its 3 steps change clearly.", "/mpa/result/study/steps"],
            ["How alike are the samples?", "The groups differ more than the samples within a group in species and in pathways.",
                "/mpa/result/study/alike"]
        ]);
        expect(page.get(".study-page__sure h2").text()).toBe("What does “clear” mean?");
        expect(page.get(".question-invitation a").attributes("href")).toBe("/mpa/result/study/question");
    });

    it("shows a small picture with every answer", async () => {
        const page = await openReport(OverviewPage, study());

        const cells = (title: string) =>
            card(page, title).findAll("tbody tr").map(row => row.findAll("th, td").map(text));
        expect(cells("What changed?")).toEqual([["Oscillospiraceae", "0", "3"], ["Lachnospiraceae", "1", "0"]]);
        expect(cells("Why did it change?")).toEqual([
            ["The same microbes make more or less", "", "0"], ["More or fewer of the microbes", "", "1"],
            ["Both at once", "", "1"], ["We cannot tell", "", "0"]
        ]);
        expect(card(page, "Why did it change?").findAll("[role=img]").map(marks => marks.attributes("aria-label")))
            .toEqual(["0 more, 0 less", "0 more, 1 less", "1 more, 0 less", "0 more, 0 less"]);
        expect(card(page, "Why did it change?").findAll(".change-mark").map(mark => mark.classes("change-mark--more")))
            .toEqual([false, true]);
        expect(cells("Who does what?").map(([name]) => name)).toEqual(["Sugar for later", "Energy from food"]);
        expect(card(page, "Who does what?").findAll("[role=img]").map(discs => discs.attributes("aria-label")))
            .toEqual(["1.2% → 30%, clear", "15% → 4.1%, clear"]);
        const pathway = card(page, "Which steps change?").get(".small-pathway");
        expect(pathway.findAll(".small-pathway__step--more")).toHaveLength(3);
        expect(pathway.findAll(".small-pathway__step--less")).toHaveLength(0);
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
            .toEqual(["Same group: 6 pairs, middle value 0.26%", "Different groups: 9 pairs, middle value 58%"]);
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
        expect(text(card(page, "Who is there?").get("[role=status]"))).toBe("Looking up the names…");
        expect(card(page, "What changed?").find("table").exists()).toBe(false);

        open();
        await flushPromises();
        expect(cardAnswer(page, "Why did it change?")).toBe("1 pathway changes clearly.");
        expect(facts(page)[0]).toBe("Pathways that change: 1");
    });

    it("says so when nothing changes clearly", async () => {
        const enzymes = ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme));
        const page = await openReport(OverviewPage, studyOf(peptides(60, HALLII, EQUAL), ...enzymes));

        expect(facts(page)).toEqual([
            "Pathways that change: 0", "Changes inside families: 0", "Protein from microbes: 100% → 100%",
            "Peptides with a match: 100%"
        ]);
        expect(cardAnswer(page, "What changed?")).toBe("No clear changes inside the families.");
        expect(cardAnswer(page, "Why did it change?")).toBe("No pathway changes clearly.");
        expect(cardAnswer(page, "Who is there?")).toBe("No species changes clearly.");
        expect(cardAnswer(page, "How alike are the samples?"))
            .toBe("We cannot tell whether the groups differ: in species and in pathways this can be chance.");
    });

    it("has no picture of a pathway of which most enzymes have no place", async () => {
        const enzymes = [1, 2, 3].map(i => peptides(5, HALLII, EQUAL, `EC:7.7.7.${i}`));
        const page = await openReport(OverviewPage, studyOf(peptides(60, HALLII, EQUAL), ...enzymes));

        expect(cardAnswer(page, "Which steps change?")).toBe("Vitamins: None of its 3 steps changes clearly.");
        expect(card(page, "Which steps change?").find("svg").exists()).toBe(false);
    });

    it("says so when no microbe is known", async () => {
        const page = await openReport(OverviewPage, studyOf(peptides(20, HUMAN, EQUAL)));

        expect(cardAnswer(page, "How alike are the samples?")).toBe("We know too few of the microbes.");
    });

    it("tells what changes in all microbes together when nothing changes inside the families", async () => {
        const page = await openReport(OverviewPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, LESS.map(amount => amount > 200 ? 10 * amount : 1)),
            ...ENERGY.map(enzyme => peptides(5, HALLII, LESS.map(amount => amount > 200 ? 10 * amount : 1), enzyme))
        ));

        expect(facts(page)).toContain("Changes inside families: 0");
        expect(cardAnswer(page, "What changed?")).toBe("No clear changes inside the families. "
            + "All microbes together have clearly more or less of 3 enzymes.");
    });

    it("does not say that no pathway changes when there are too few enzymes to test one", async () => {
        const page = await openReport(OverviewPage, studyOf(peptides(60, HALLII, EQUAL)));

        expect(cardAnswer(page, "Why did it change?")).toBe("There are too few enzymes.");
    });

    it("tells why the microbes are not compared when a sample has none", async () => {
        const page = await openReport(OverviewPage, studyOf(
            peptides(60, HALLII, [0, ...EQUAL.slice(1)]), peptides(20, HUMAN, EQUAL)
        ));

        for (const title of ["Who is there?", "Why did it change?"]) {
            expect(cardAnswer(page, title)).toBe("A sample has no microbes, so they are not compared.");
        }
    });

    it("names every species that has a colour in the bars", async () => {
        const page = await openReport(OverviewPage, studyOf(
            ...Array.from({ length: 8 }, (_, i) => peptides(10, HALLII, EQUAL.map(amount => (9 - i) * amount))
                .map(peptide => ({ ...peptide, species: [1000 + i] })))
        ));

        expect(card(page, "Who is there?").findAll("li em")).toHaveLength(6);
        expect(card(page, "Who is there?").get("[role=img]").attributes("aria-label")).toMatch(/Species 1005 [\d.]+%, Other species/);
    });

    it("tells which family gains most when no species is known", async () => {
        const page = await openReport(OverviewPage, studyOf(
            peptides(60, BACTEROIDACEAE, MORE), peptides(60, HALLII, LESS).map(peptide => ({ ...peptide, species: [] }))
        ));

        expect(card(page, "Who is there?").find("em").exists()).toBe(false);
        expect(cardAnswer(page, "Which steps change?")).toBe("There are too few enzymes.");
        expect(cardAnswer(page, "Who is there?"))
            .toBe("Bacteroidaceae gains most, Lachnospiraceae loses most.");
        expect(card(page, "Who is there?").find("li").exists()).toBe(false);
    });

    it("only shows who is there when the groups are too small", async () => {
        const page = await openReport(OverviewPage, study(), 2);

        expect(answer(page)).toBe("The groups are too small to tell which changes are clear. That needs at least three "
            + "samples in each group.");
        expect(facts(page).map(fact => fact.split(":")[0])).toEqual(["Protein from microbes", "Peptides with a match"]);
        expect(cardAnswer(page, "What changed?")).toBe("The groups are too small for a test.");
        expect(cardAnswer(page, "Why did it change?")).toBe("The groups are too small for a test.");
        expect(cardAnswer(page, "Who is there?")).toBe("2 species and 2 families.");
        expect(page.findAll("table")).toHaveLength(0);
        expect(page.find(".question-invitation").exists()).toBe(false);
    });

    it("answers what it can when the pathways cannot be loaded, and can try again", async () => {
        vi.spyOn(console, "warn").mockImplementationOnce(() => undefined);
        pathwayPilot.failing = true;
        const page = await openReport(OverviewPage, study());

        expect(cardAnswer(page, "Who is there?")).toBe("F. prausnitzii gains most, A. hallii loses most.");
        expect(facts(page)[0]).toBe("Changes inside families: 4");
        expect(page.get(".ui-callout").text()).toContain("The pathways could not be loaded");
        expect(cardAnswer(page, "Why did it change?")).toBe("The pathways could not be loaded.");
        expect(cardAnswer(page, "Who does what?")).toBe("The pathways could not be loaded.");
        expect(cardAnswer(page, "Which steps change?")).toBe("The steps could not be loaded.");

        pathwayPilot.failing = false;
        await click(page, "Try again");
        expect(FakeWorker.started).toHaveLength(3);
    });
});
