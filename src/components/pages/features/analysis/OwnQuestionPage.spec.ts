// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import type { Page } from "../../../../../tests/unit/mountComponent";
import {
    BACTEROIDACEAE, click, fakeNames, HALLII, HUMAN, openPage, openReport, peptides, PRAUSNITZII, studyOf, text
} from "../../../../../tests/unit/studyReport";
import useStudyQuestionStore from "@/store/StudyQuestionStore";
import useStudyStore from "@/store/StudyStore";
import OwnQuestionPage from "./OwnQuestionPage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const EQUAL = [100, 101, 99, 100, 99, 101];
const ENERGY = ["EC:8.8.8.1", "EC:8.8.8.2", "EC:8.8.8.3"];
/**
 * The first enzyme changes clearly. The second one only as one question. The third one goes up in most peptides, and down
 * in one large one.
 */
const study = () => studyOf(
    peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, EQUAL),
    peptides(5, PRAUSNITZII, [100, 101, 99, 400, 404, 396], "EC:9.9.9.1"),
    peptides(5, PRAUSNITZII, [100, 130, 80, 150, 190, 155], "EC:9.9.9.2"),
    peptides(5, PRAUSNITZII, [10, 11, 9, 20, 21, 19], "EC:9.9.9.3"),
    peptides(1, PRAUSNITZII, [2000, 2010, 1990, 100, 110, 90], "EC:9.9.9.3"),
    ...ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme)),
    peptides(20, BACTEROIDACEAE, EQUAL)
);

const card = (page: Page) => page.get("[aria-label='The answer']");
const headline = (page: Page) => text(card(page).get("h2"));
const listed = (page: Page) => page.findAll("[aria-labelledby=your-questions] li button")
    .map(button => [text(button), button.attributes("aria-pressed")]);
const limits = (page: Page) => page.findAll(".question-limits > div")
    .map(row => [text(row.get("dt")), text(row.get("dd"))]);

const select = (page: Page, label: string) =>
    page.findAll("form button").find(button => button.attributes("aria-label")?.startsWith(label));
/** Opens a select, and gives its choices. */
const choices = async (page: Page, label: string) => {
    await select(page, label)!.trigger("click");
    await flushPromises();
    return page.findAll(`[role=listbox][aria-label="${label}"] [role=option]`);
};
const choose = async (page: Page, label: string, title: string) => {
    await (await choices(page, label)).find(option => option.text() === title)!.trigger("click");
    await flushPromises();
};
const ask = async (page: Page, enzyme: string) => {
    await choose(page, "Family", "Oscillospiraceae");
    await choose(page, "What do you want to know?", "Does it make more or less of an enzyme?");
    await choose(page, "Which enzyme?", enzyme);
    await page.get("form").trigger("submit");
};

describe("OwnQuestionPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        resetFakes();
        fakeNames({ "EC:9.9.9.1": "sugar maker", "EC:9.9.9.2": "Aldolase", "EC:9.9.9.3": "Syrup maker" });
    });

    it("starts without a question", async () => {
        const page = await openReport(OwnQuestionPage, study());

        expect(text(card(page))).toBe("Your answer appears here.");
        expect(page.find("[aria-labelledby=your-questions]").exists()).toBe(false);
        expect(limits(page)).toEqual([
            ["1 question", "1 in 20 studies"], ["2 questions", "1 in 40 studies"], ["3 questions", "1 in 60 studies"],
            ["all 6 enzymes in the families at once", "1 in 60 studies"]
        ]);
        expect(text(page.get(".study-page__sure"))).toContain("only when you choose it first");
    });

    it("only offers what can be tested for the family", async () => {
        const page = await openReport(OwnQuestionPage, study());

        expect((await choices(page, "Family")).map(text))
            .toEqual(["Bacteroidaceae", "Lachnospiraceae", "Oscillospiraceae"]);
        const kinds = await choices(page, "What do you want to know?");
        expect(kinds.map(kind => kind.attributes("aria-disabled"))).toEqual(["true", "true", undefined]);
        expect(select(page, "What do you want to know?")!.text()).toBe("Is the family more or less common?");
        expect(select(page, "Which")).toBeUndefined();

        await choose(page, "Family", "Oscillospiraceae");
        expect(select(page, "What do you want to know?")!.text()).toBe("Does it make more or less of an enzyme?");
        // By name, whatever the capitals are
        expect((await choices(page, "Which enzyme?")).map(text))
            .toEqual(["Aldolase (9.9.9.2)", "sugar maker (9.9.9.1)", "Syrup maker (9.9.9.3)"]);
    });

    it("answers a question about an enzyme", async () => {
        const page = await openReport(OwnQuestionPage, study());
        await ask(page, "sugar maker (9.9.9.1)");

        expect(text(card(page))).toContain("Does sugar maker (9.9.9.1) in Oscillospiraceae differ?");
        expect(headline(page)).toBe("Yes, there is 4 times more of it in Ill");
        expect(card(page).find(".change-mark--more").exists()).toBe(true);
        expect(text(card(page))).toContain("It also stands out if we test everything at once.");
        expect(text(card(page))).toMatch(/→ .*% 4 times more \(of all protein of the family, 5 peptides\)/);
        expect(text(card(page))).toContain("The typical peptide is 4 times more.");
        expect(text(card(page))).toContain("Healthy Ill");
        expect(listed(page)).toEqual([["sugar maker (9.9.9.1) in Oscillospiraceae more", "true"]]);
        expect(limits(page)[0]).toEqual(["1 question (you now)", "1 in 20 studies"]);
    });

    it("says when a change only stands out as one question, and is stricter with more of them", async () => {
        const page = await openReport(OwnQuestionPage, study());
        await ask(page, "Aldolase (9.9.9.2)");

        expect(headline(page)).toBe("Yes, there is 1.6 times more of it in Ill");
        expect(text(card(page))).toContain("If we test all 6 enzymes in the families at once, this change does not stand "
            + "out. As one question, it does.");

        await ask(page, "sugar maker (9.9.9.1)");
        await page.get("[aria-labelledby=your-questions] li button").trigger("click");
        expect(headline(page)).toBe("We cannot say");
        expect(card(page).find(".change-mark").exists()).toBe(false);
        expect(text(card(page))).toContain("For a yes, we ask for at most 1 of 40 studies (p = 0.025).");
        expect(text(card(page))).not.toContain("stand out");
        expect(listed(page)).toEqual([
            ["Aldolase (9.9.9.2) in Oscillospiraceae we cannot say", "true"], ["sugar maker (9.9.9.1) in Oscillospiraceae more", "false"]
        ]);
    });

    it("does not say yes when the average goes the other way", async () => {
        const page = await openReport(OwnQuestionPage, study());
        await ask(page, "Syrup maker (9.9.9.3)");

        expect(headline(page)).toBe("We cannot say");
        expect(text(card(page))).toContain("(p = 0.00069)");
        expect(text(card(page))).not.toContain("For a yes");
        expect(text(card(page))).toContain("The average and the typical value do not point in the same direction.");
    });

    it("does not say yes when the average hardly shows the change", async () => {
        // One large peptide of the enzyme stays the same
        const page = await openReport(OwnQuestionPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(5, PRAUSNITZII, [100, 101, 99, 400, 404, 396], "EC:9.9.9.1"),
            peptides(1, PRAUSNITZII, EQUAL.map(amount => 30 * amount), "EC:9.9.9.1")
        ));
        await page.get("form").trigger("submit");

        expect(headline(page)).toBe("We cannot say");
        expect(text(card(page))).toContain("The average shows less than half of this change");
        expect(text(card(page))).not.toContain("point in the same direction");
    });

    it("tells why a family that changes too much has no enzymes to ask about", async () => {
        const page = await openReport(OwnQuestionPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(60, HALLII, [100, 101, 99, 1, 1, 1], "EC:9.9.9.1")
        ));
        const reason = "This family changes more than 5 times itself.";

        await choose(page, "Family", "Oscillospiraceae");
        expect(page.get("form").text()).not.toContain(reason);
        await choose(page, "Family", "Lachnospiraceae");
        expect(page.get("form").text()).toContain(reason);
        expect((await choices(page, "What do you want to know?")).map(kind => kind.attributes("aria-disabled")))
            .toEqual(["true", "true", undefined]);
    });

    it("answers questions about a pathway and about a family", async () => {
        const page = await openReport(OwnQuestionPage, study());
        await choose(page, "Family", "Lachnospiraceae");
        // Without a name, only the code
        expect(select(page, "Which enzyme?")!.text()).toBe("8.8.8.1");
        await choose(page, "What do you want to know?", "Does it use a pathway more or less?");
        await choose(page, "Which pathway?", "Energy from food (map2)");
        await page.get("form").trigger("submit");

        expect(text(card(page))).toContain("Does Energy from food (map2) in Lachnospiraceae differ?");
        expect(text(card(page))).toContain("15 peptides)");

        await choose(page, "What do you want to know?", "Is the family more or less common?");
        await page.get("form").trigger("submit");
        expect(text(card(page))).toContain("Does the family Lachnospiraceae differ?");
        expect(text(card(page))).toContain("(of all microbes, 75 peptides)");
        expect(text(card(page))).not.toContain("typical peptide");
    });

    it("does not speak of a list when only one enzyme is tested", async () => {
        const page = await openReport(OwnQuestionPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(5, PRAUSNITZII, [100, 101, 99, 400, 404, 396], "EC:9.9.9.1")
        ));
        await page.get("form").trigger("submit");

        expect(headline(page)).toBe("Yes, there is 3.3 times more of it in Ill");
        expect(text(card(page))).not.toContain("at once");
        expect(limits(page)).toHaveLength(3);
    });

    it("cannot ask whether a family is more common when a sample has no microbes", async () => {
        const page = await openReport(OwnQuestionPage, studyOf(
            peptides(60, PRAUSNITZII, [0, 100, 100, 100, 100, 100]), peptides(5, HUMAN, EQUAL),
            peptides(5, PRAUSNITZII, [0, 100, 100, 100, 100, 100], "EC:9.9.9.1")
        ));

        const kinds = await choices(page, "What do you want to know?");
        expect(kinds.map(kind => kind.attributes("aria-disabled"))).toEqual([undefined, "true", "true"]);
    });

    it("counts a question once, and keeps them on another page", async () => {
        const page = await openReport(OwnQuestionPage, study());
        await ask(page, "sugar maker (9.9.9.1)");
        await page.get("form").trigger("submit");
        await ask(page, "Aldolase (9.9.9.2)");
        await ask(page, "Syrup maker (9.9.9.3)");
        await choose(page, "Family", "Bacteroidaceae");
        await page.get("form").trigger("submit");
        await page.findAll("[aria-labelledby=your-questions] li button")[2].trigger("click");
        expect(limits(page)[3]).toEqual(["4 questions (you now)", "1 in 80 studies"]);

        const { wrapper: later } = await openPage(OwnQuestionPage);
        expect(later.findAll("[aria-labelledby=your-questions] li")).toHaveLength(4);
        // The form has the question that was shown last
        expect(later.findAll("form button").map(text).slice(0, 3))
            .toEqual(["Oscillospiraceae", "Does it make more or less of an enzyme?", "Syrup maker (9.9.9.3)"]);

        await click(page, "Clear my questions");
        expect(text(card(page))).toBe("Your answer appears here.");
        expect(page.find("[aria-labelledby=your-questions]").exists()).toBe(false);
    });

    it("keeps the questions when the same groups are compared again, and forgets them with other samples", async () => {
        const page = await openReport(OwnQuestionPage, study());
        await ask(page, "sugar maker (9.9.9.1)");
        await ask(page, "Aldolase (9.9.9.2)");

        const store = useStudyStore();
        const comparing = store.compare();
        await flushPromises();
        // Without a result for the first question, the second one stays as strict
        const { annotations } = store.comparison!;
        FakeWorker.started[2].answer({
            ...store.comparison,
            annotations: { ...annotations, EC: annotations.EC.filter(({ annotation }) => annotation !== "EC:9.9.9.1") }
        });
        await comparing;
        await flushPromises();
        expect(listed(page).map(([question]) => question)).toEqual(["Aldolase (9.9.9.2) in Oscillospiraceae we cannot say"]);

        store.leftOut = [store.firstSamples[0].id];
        expect(useStudyQuestionStore().questions).toEqual([]);
    });

    it("tells why a proven change is not a clear one on the other pages", async () => {
        const page = await openReport(OwnQuestionPage, studyOf(
            peptides(60, PRAUSNITZII, EQUAL), peptides(5, PRAUSNITZII, [100, 101, 99, 135, 136, 134], "EC:9.9.9.1"),
            peptides(5, PRAUSNITZII, EQUAL, "EC:9.9.9.2")
        ));
        await ask(page, "sugar maker (9.9.9.1)");

        expect(headline(page)).toMatch(/^Yes, there is 1\.3 times more of it in Ill$/);
        expect(text(card(page))).toContain("On the other pages it is not a clear change");
        expect(text(card(page))).not.toContain("also stands out");
    });

    it("needs three samples in each group", async () => {
        const page = await openReport(OwnQuestionPage, study(), 2);

        expect(text(page.get(".study-page__answer"))).toContain("three samples");
        expect(page.find("form").exists()).toBe(false);
        expect(page.find(".question-limits").exists()).toBe(false);
    });

    it("says so when there is nothing to ask about", async () => {
        const page = await openReport(OwnQuestionPage, studyOf(peptides(5, HUMAN, EQUAL)));

        expect(text(page.get(".study-page__answer"))).toBe("We know too few of the microbes to test anything.");
        expect(page.find("form").exists()).toBe(false);
        expect(page.find(".study-page__sure").exists()).toBe(false);
    });
});
