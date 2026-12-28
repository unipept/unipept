// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import mountComponent, { choose, chooseIn, openedDetails, type Page, toggleDetails } from "../../../../../tests/unit/mountComponent";
import { noOtherRanks } from "../../../../../tests/unit/noOtherRanks";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { Study, StudyPeptide } from "@/logic/processors/study/StudyAnalysis";
import { compareStudy } from "@/logic/processors/study/StudyComparison";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useOntologyStore from "@/store/OntologyStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import WhatChangedPage from "./WhatChangedPage.vue";

const { saveBlobAs } = vi.hoisted(() => ({ saveBlobAs: vi.fn() }));
vi.mock("@/composables/useBlobDownload", () => ({ default: () => ({ saveBlobAs }) }));
vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: {} }, { path: "/study", name: "mpaStudy", component: {} }]
});

const PRAUSNITZII = 853, HALLII = 39488, INTESTINALIS = 166486, OSCILLO = 216572, LACHNO = 186803;
const TAXA: Record<number, string> = {
    [PRAUSNITZII]: "Faecalibacterium prausnitzii", [HALLII]: "Anaerobutyricum hallii", [INTESTINALIS]: "Roseburia intestinalis",
    [OSCILLO]: "Oscillospiraceae", [LACHNO]: "Lachnospiraceae"
};
const FUNCTIONS: Record<string, string> = {
    "EC:2.3.1.54": "formate C-acetyltransferase", "GO:0008861": "formate C-acetyltransferase activity",
    "IPR:IPR000001": "Glycyl radical domain", "EC:9.9.9.1": "sugar store enzyme"
};

/** Peptides that have the same amounts and annotations. */
const peptides = (count: number, family: number, species: number[], amounts: number[], ...annotations: string[]) =>
    Array.from({ length: count }, (): StudyPeptide =>
        ({ sequence: "AALTER", family, species, annotations, amounts: new Float64Array(amounts) }));
/** The proteins that do not change. */
const others = (family: number, species: number) => peptides(60, family, [species], [100, 101, 99, 100, 99, 101]);

/** One protein with three names goes down, and one with one name goes up. */
const down = () => peptides(6, LACHNO, [HALLII], [200, 210, 190, 20, 21, 19], "EC:2.3.1.54", "GO:0008861", "IPR:IPR000001");
const up = () => peptides(5, OSCILLO, [PRAUSNITZII], [20, 21, 19, 200, 210, 190], "EC:9.9.9.9");

const studyOf = (...all: StudyPeptide[][]): Study => {
    const rows = [...others(OSCILLO, PRAUSNITZII), ...others(LACHNO, HALLII), ...all.flat()];
    const sumOf = (own: StudyPeptide[]) =>
        Float64Array.from({ length: 6 }, (_, i) => own.reduce((sum, { amounts }) => sum + amounts[i], 0));
    const totals = sumOf(rows);
    return {
        peptides: rows, nearMisses: new Map(), otherRanks: noOtherRanks(), ownPeptides: new Map(), animalsAndPlants: new Set(),
        species: new Map([PRAUSNITZII, HALLII].map(id => [id, sumOf(rows.filter(({ species }) => species[0] === id))])),
        families: new Map([OSCILLO, LACHNO].map(id => [id, sumOf(rows.filter(({ family }) => family === id))])),
        totals, measured: totals, microbes: totals
    };
};

/** The page of a project with two groups of this many samples, after the report is made. */
const openReport = async (study: Study, samples = 3) => {
    const project = useProjectAnalysisStore();
    for (const name of ["Healthy", "Ill"]) {
        const group = project.addGroup(name);
        for (let i = 1; i <= samples; i++) {
            project.addAnalysis(group, `${name} ${i}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    }
    const { page } = await mountComponent(WhatChangedPage, {}, {}, [router]);
    await click(page, "Make the report");
    FakeWorker.started[0].answer(study);
    await flushPromises();
    if (FakeWorker.started.length > 1) {
        await answerComparison();
    }
    return page;
};
const answerComparison = async () => {
    const worker = FakeWorker.started.at(-1)!;
    worker.answer(compareStudy(worker.received as Parameters<typeof compareStudy>[0]));
    await flushPromises();
};
const text = (element: { text: () => string }) => element.text().replace(/[\s\u2009]+/g, " ");
const answer = (page: Page) => text(page.get(".study-page__answer"));
const click = async (page: Page, name: string) => {
    await page.findAll("button").find(button => button.text() === name)!.trigger("click");
    await flushPromises();
};
/** For every change its name, how large it is, and who makes it. */
const changes = (page: Page) => page.findAll(".changes-card__table tbody").map(body => {
    const [name, , size, makers] = body.get("tr").findAll("th, td");
    return [text(name.get(".study-table__name")), text(size), text(makers)];
});
const details = (page: Page) => page.findAll(".detail-columns").map(text);

describe("WhatChangedPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        saveBlobAs.mockReset().mockResolvedValue(true);
        resetFakes();
        const ontology = useOntologyStore();
        vi.spyOn(ontology, "updateNcbiOntology").mockImplementation(async ids => ids.forEach(id =>
            ontology.ncbiOntology.set(id, {
                id, name: TAXA[id], rank: "species", lineage: Object.values(NcbiRank).map(() => 0)
            })));
        for (const [update, definitions] of [
            ["updateEcOntology", "ecOntology"], ["updateGoOntology", "goOntology"], ["updateIprOntology", "iprOntology"]
        ] as const) {
            vi.spyOn(ontology, update).mockImplementation(async codes => codes.filter(code => FUNCTIONS[code]).forEach(code =>
                (ontology[definitions] as Map<string, unknown>).set(code, { code, name: FUNCTIONS[code], namespace: "" })));
        }
    });

    it("answers how many proteins change, and shows each on one line", async () => {
        const page = await openReport(studyOf(down(), up()));

        expect(answer(page)).toBe("2 clear changes: 1 goes up and 1 goes down. All of them are 2 times or more. "
            + "One protein often has several names. We put the 4 names for the same proteins together.");
        // An enzyme without a known name has its code
        expect(changes(page)).toEqual([
            ["formate C-acetyltransferase", "17% → 2.0%8.5 times less, clear", "Lachnospiraceae mostly A. hallii"],
            ["9.9.9.9", "1.6% → 14%8.7 times more, clear", "Oscillospiraceae mostly F. prausnitzii"]
        ]);
        expect(page.findAll("td .change-mark").map(mark => mark.classes().at(-1))).toEqual(["change-mark--less", "change-mark--more"]);
        expect(page.findAll(".family-balance tbody tr").map(row => row.findAll("th, td").map(text))).toEqual([
            ["Lachnospiraceae", "1", "0"], ["Oscillospiraceae", "0", "1"]
        ]);
        expect(page.findAll(".card-legend li").map(text)).toEqual(["Healthy", "Ill", "clearly more or less"]);
    });

    it("shows the details of one change at a time, when the user asks for them", async () => {
        const page = await openReport(studyOf(down(), up()));
        expect(details(page)).toEqual([]);

        await toggleDetails(page, "formate C-acetyltransferase");
        expect(details(page)).toHaveLength(1);
        expect(details(page)[0]).toContain("17% → 2.0% of the protein of the family: 8.5 times less.");
        expect(details(page)[0]).toContain("The typical peptide is 9.8 times less.");
        expect(details(page)[0]).toContain("We tested 2 enzymes in the families at once.");
        expect(page.findAll(".detail-columns li").map(text)).toEqual([
            "formate C-acetyltransferase activity GO term GO:0008861", "Glycyl radical domain InterPro IPR000001"
        ]);

        await toggleDetails(page, "9.9.9.9");
        expect(details(page)).toHaveLength(1);
        expect(details(page)[0]).toContain("1.6% → 14%");
        expect(details(page)[0]).not.toContain("Other names");
        expect(openedDetails(page)).toEqual(["9.9.9.9"]);
        expect(page.findAll("th .study-table__note").map(text)).toEqual(["Enzyme 2.3.1.54, 2 other names", "Enzyme 9.9.9.9"]);

        await toggleDetails(page, "9.9.9.9");
        expect(details(page)).toEqual([]);
    });

    it.each([
        { answer: "1 clear change: it goes up.", all: () => [up()] },
        { answer: "2 clear changes: all go down. 1 of them is 2 times or more.", all: () => [
            peptides(5, LACHNO, [HALLII], [100, 101, 99, 10, 11, 9], "EC:1.1.1.1"),
            peptides(5, LACHNO, [HALLII], [100, 101, 99, 60, 61, 59], "EC:1.1.1.2")
        ] }
    ])("answers in few words: $answer", async ({ answer: expected, all }) => {
        // Every change has one name, so there is nothing to put together
        expect(answer(await openReport(studyOf(...all())))).toBe(expected);
    });

    it("tells how much the typical peptide changes when one large peptide hides it", async () => {
        const page = await openReport(studyOf(
            peptides(5, OSCILLO, [PRAUSNITZII], [20, 21, 19, 40, 41, 39], "EC:9.9.9.9"),
            peptides(1, OSCILLO, [PRAUSNITZII], [150, 151, 149, 160, 161, 159], "EC:9.9.9.9")
        ));

        expect(changes(page)[0][1]).toBe("4.0% → 5.7%1.4 times more, clear");
        await toggleDetails(page, "9.9.9.9");
        expect(details(page)[0]).toContain("The typical peptide is 2 times more.");
    });

    it("warns when the whole family changes too", async () => {
        const growing = studyOf(up());
        growing.peptides.filter(({ family }) => family === OSCILLO).forEach(({ amounts }) =>
            [3, 4, 5].forEach(sample => amounts[sample] *= 4));
        growing.totals.forEach((total, sample) => growing.totals[sample] = sample < 3 ? total : 1.5 * total);
        const page = await openReport(growing);

        await toggleDetails(page, "9.9.9.9");
        expect(details(page)[0]).toMatch(/The whole family is [\d.]+ times more too\./);
    });

    it("tells who makes it in each group", async () => {
        const page = await openReport(studyOf(
            peptides(5, LACHNO, [HALLII], [90, 92, 88, 50, 51, 49], "EC:2.3.1.54"),
            peptides(5, LACHNO, [INTESTINALIS], [10, 10, 10, 300, 310, 290], "EC:2.3.1.54"),
            peptides(5, OSCILLO, [], [20, 21, 19, 200, 210, 190], "EC:9.9.9.8"),
            [1, 2, 3].flatMap(id => peptides(3, OSCILLO, [id], [20, 21, 19, 150, 160, 140], "EC:9.9.9.9"))
        ));

        expect(Object.fromEntries(changes(page).map(([name, , makers]) => [name, makers]))).toEqual({
            "formate C-acetyltransferase": "Lachnospiraceae mostly A. hallii in Healthy mostly R. intestinalis in Ill",
            "9.9.9.8": "Oscillospiraceae species not known",
            "9.9.9.9": "Oscillospiraceae several species"
        });
    });

    it("gives a pathway that is nearly one enzyme the name of the enzyme", async () => {
        // The enzyme itself has one peptide too few for a test
        const amounts = [20, 21, 19, 200, 210, 190];
        const page = await openReport(studyOf(
            peptides(4, OSCILLO, [PRAUSNITZII], amounts, "EC:9.9.9.1"),
            peptides(1, OSCILLO, [PRAUSNITZII], amounts, "EC:9.9.9.2", "EC:9.9.9.3")
        ));

        expect(changes(page).map(([name]) => name)).toEqual(["sugar store enzyme"]);
        await toggleDetails(page, "sugar store enzyme");
        expect(details(page)[0]).toContain("Nearly all of the pathway Sugar for later is this one enzyme here.");
    });

    describe("with many changes", () => {
        /** Twelve proteins, each a bit larger than the last one. The even ones go down. */
        const many = () => studyOf(...Array.from({ length: 12 }, (_, i) => {
            const amounts = [20, 21, 19, 200 + 10 * i, 210 + 10 * i, 190 + 10 * i];
            return peptides(5, OSCILLO, [PRAUSNITZII],
                i % 2 === 0 ? amounts : [...amounts.slice(3), ...amounts.slice(0, 3)], `EC:9.9.8.${i + 1}`);
        }));

        it("shows the eight largest ones first", async () => {
            const page = await openReport(many());
            expect(changes(page).map(([name]) => name)).toEqual([12, 11, 10, 9, 8, 7, 6, 5].map(i => `9.9.8.${i}`));

            await click(page, "Show all 12 changes");
            expect(changes(page)).toHaveLength(12);
            await click(page, "Show the 8 largest changes");
            expect(changes(page)).toHaveLength(8);
        });

        it("can show one direction", async () => {
            const page = await openReport(many());

            await choose(page, "Less");
            expect(changes(page)).toHaveLength(6);
            expect(changes(page).every(([, size]) => size.includes("less"))).toBe(true);
            await choose(page, "More");
            expect(changes(page).every(([, size]) => size.includes("more"))).toBe(true);
        });
    });

    it("says so when nothing goes in the chosen direction", async () => {
        const page = await openReport(studyOf(up()));

        await choose(page, "Less");

        expect(changes(page)).toEqual([]);
        expect(page.get(".changes-card__none").text()).toBe("No function goes down clearly.");
    });

    it("saves every name of every change, with a number for the names of the same proteins", async () => {
        const page = await openReport(studyOf(down(), up()));

        await chooseIn(page, "Download the changes", "Tab separated");

        const [blob, filename] = saveBlobAs.mock.calls[0];
        expect(filename).toBe("unipept_changes_table.tsv");
        const [header, ...rows] = (await blob.text()).split("\n").map((row: string) => row.split("\t"));
        expect(header.slice(0, 7)).toEqual(["Change", "Name", "Code", "Family", "Mostly made by",
            "Part of the family in Healthy", "Part of the family in Ill"]);
        expect(rows.map((row: string[]) => [...row.slice(0, 5), row.at(-1)])).toEqual([
            ["1", "formate C-acetyltransferase", "Enzyme 2.3.1.54", "Lachnospiraceae", "Anaerobutyricum hallii", "6"],
            ["1", "formate C-acetyltransferase activity", "GO term GO:0008861", "Lachnospiraceae", "Anaerobutyricum hallii", "6"],
            ["1", "Glycyl radical domain", "InterPro IPR000001", "Lachnospiraceae", "Anaerobutyricum hallii", "6"],
            ["2", "9.9.9.9", "Enzyme 9.9.9.9", "Oscillospiraceae", "Faecalibacterium prausnitzii", "5"]
        ]);
        expect(rows.every((row: string[]) => row.slice(5).every(cell => Number.isFinite(Number(cell))))).toBe(true);
    });

    it("compares without pathways when these cannot be loaded, and can try again", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        pathwayPilot.failing = true;
        const page = await openReport(studyOf(up()));
        expect(page.get(".ui-callout").text()).toContain("The pathways could not be loaded");
        expect(changes(page)).toHaveLength(1);
        warn.mockRestore();

        pathwayPilot.failing = false;
        await click(page, "Try again");
        await answerComparison();

        expect(page.find(".ui-callout").exists()).toBe(false);
        expect(changes(page)).toHaveLength(1);
    });

    it("tells that nothing changes clearly, and what that means", async () => {
        const page = await openReport(studyOf());

        expect(answer(page)).toContain("No clear changes. That does not mean that nothing changes.");
        expect(page.find(".report-card").exists()).toBe(false);
    });

    it("gives no answer about groups that are too small", async () => {
        const page = await openReport(studyOf(up()), 2);

        expect(answer(page)).toBe("The groups are too small to tell which changes are clear. "
            + "That needs at least three samples in each group.");
        expect(page.find(".report-card").exists()).toBe(false);
    });
});
