// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import mountComponent, {
    choose, facts, openedDetails, type Page, toggleDetails, type
} from "../../../../../tests/unit/mountComponent";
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
        ({ sequence: "AALTER", family, species, annotations, isAnimalOrPlant: false, amounts: new Float64Array(amounts) }));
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
        peptides: rows, nearMisses: new Map(), otherRanks: noOtherRanks(), otherRanksOfAll: noOtherRanks(), higherTaxa: new Map(), ownPeptides: new Map(), animalsAndPlants: new Set(),
        species: new Map([PRAUSNITZII, HALLII].map(id => [id, sumOf(rows.filter(({ species }) => species[0] === id))])),
        families: new Map([...new Set(rows.map(({ family }) => family))].map(id => [id, sumOf(rows.filter(({ family }) => family === id))])),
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
/** The titles of the table with all functions, and for every function its name, its code, how much there is, and the test. */
const functionTitles = (page: Page) => page.findAll(".functions-card__table thead th").map(text);
const functions = (page: Page) => page.findAll(".functions-card__table tbody").map(body => {
    const [name, , ...rest] = body.get("tr").findAll("th, td");
    return [
        text(name.get(".study-table__name")), text(name.get(".study-table__note")),
        ...rest.filter(cell => cell.find("button").exists() === false).map(text)
    ];
});
/** The card with this id on its title. */
const card = (page: Page, id: string) => page.findAll(".report-card").find(element => element.find(`#${id}`).exists())!;
const downloadTable = async (page: Page, id: string) => {
    await card(page, id).get("button[aria-label='Download the table']").trigger("click");
    await page.findAll("[role=menuitem]").find(item => item.text().includes("Tab separated"))!.trigger("click");
    await flushPromises();
    const [blob, filename] = saveBlobAs.mock.calls[0];
    const [header, ...rows]: string[][] = (await blob.text()).split("\n").map((row: string) => row.split("\t"));
    return { filename, header, rows };
};
const details = (page: Page) => page.findAll(".detail-columns").map(text);

/** What the page says about the families that it does not compare. */
const notCompared = (page: Page) => page.findAll(".ui-callout").map(text).filter(line => line.startsWith("Not compared:"));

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

    const disappearing = (id: number, second = 0) => {
        TAXA[id] = `Family ${id}`;
        return peptides(60, id, [], [100 + id, 101 + id, 99 + id, second, second, second]);
    };

    it("names a family that changes too much to compare, also when nothing else changes", async () => {
        const rest = "A family that changes more than 5 times itself has too little protein left in one of the groups.";
        const page = await openReport(studyOf(disappearing(1)));
        expect(answer(page)).toContain("No clear changes inside the families.");
        expect(answer(page)).not.toContain("Below is everything");
        expect(notCompared(page)).toEqual([`Not compared: Family 1 (more than 10 times less). ${rest}`]);
    });

    it("names the largest five of the families that change too much", async () => {
        const page = await openReport(studyOf(...[1, 2, 3, 4, 5, 6, 7].map(id => disappearing(id, id / 100))));
        expect(notCompared(page)[0])
            .toMatch(/^Not compared: Family 7 .*, Family 3 \(more than 10 times less\) and 2 other families\. /);
    });

    it("finds a family, and says so when there is none with that name", async () => {
        const page = await openReport(studyOf(...[1, 2, 3, 4, 5, 6, 7].flatMap(id => [
            peptides(60, id, [], [100, 101, 99, 100, 99, 101]), peptides(5, id, [], [200, 210, 190, 20, 21, 19], `EC:9.9.8.${id}`)
        ])));
        const names = () => page.findAll(".family-balance tbody th").map(text);
        expect(names()).toHaveLength(6);

        await type(page, "Find a family", "family 7");
        expect(names()).toEqual(["Family 7"]);
        await type(page, "Find a family", "nothing");
        expect(names()).toEqual([]);
        expect(card(page, "per-family").get(".card-message").text()).toBe("No family matches “nothing”.");
    });

    it("answers how many proteins change, and shows each on one line", async () => {
        const page = await openReport(studyOf(down(), up()));

        expect(facts(page)).toEqual(["Clear changes: 2", "Go up: 1", "Go down: 1", "2 times or more: 2"]);
        expect(page.findAll(".study-facts .change-mark").map(mark => mark.classes().at(-1)))
            .toEqual(["change-mark--more", "change-mark--less"]);
        // An enzyme without a known name has its code
        expect(changes(page)).toEqual([
            ["formate C-acetyltransferase", "17% → 2.0%8.5 times less, clear", "Lachnospiraceae mostly A. hallii"],
            ["9.9.9.9", "1.6% → 14%8.7 times more, clear", "Oscillospiraceae mostly F. prausnitzii"]
        ]);
        expect(page.findAll(".changes-card__table td .change-mark").map(mark => mark.classes().at(-1))).toEqual(["change-mark--less", "change-mark--more"]);
        expect(page.findAll(".family-balance tbody tr").map(row => row.findAll("th, td").map(text))).toEqual([
            ["Lachnospiraceae", "1", "0"], ["Oscillospiraceae", "0", "1"]
        ]);
        expect(card(page, "changes").findAll(".card-legend li").map(text)).toEqual(["Healthy", "Ill", "clearly more", "clearly less"]);
    });

    it("shows the details of one change at a time, when the user asks for them", async () => {
        const page = await openReport(studyOf(down(), up()));
        expect(details(page)).toEqual([]);

        await toggleDetails(page, "formate C-acetyltransferase");
        expect(details(page)).toHaveLength(1);
        expect(details(page)[0]).toContain("How large is it? 8.5 times less");
        expect(details(page)[0]).toContain("Part of Lachnospiraceae in Healthy17%Part of Lachnospiraceae in Ill2.0%");
        expect(details(page)[0]).toContain("The typical peptide9.8 times less");
        expect(details(page)[0]).toContain("Corrected for 2 enzymes in the families");
        expect(page.findAll(".detail-columns li").map(text)).toEqual([
            "formate C-acetyltransferase activity GO term GO:0008861", "Glycyl radical domain InterPro IPR000001"
        ]);

        await toggleDetails(page, "9.9.9.9");
        expect(details(page)).toHaveLength(1);
        expect(details(page)[0]).toContain("8.7 times more");
        expect(details(page)[0]).not.toContain("Other names");
        expect(openedDetails(page)).toEqual(["9.9.9.9"]);
        expect(page.findAll(".changes-card__table th .study-table__note").map(text)).toEqual(["Enzyme 2.3.1.54, 2 other names", "Enzyme 9.9.9.9"]);

        await toggleDetails(page, "9.9.9.9");
        expect(details(page)).toEqual([]);
    });

    it.each([
        { counts: [1, 1, 0, 1], all: () => [up()] },
        { counts: [2, 0, 2, 1], all: () => [
            peptides(5, LACHNO, [HALLII], [100, 101, 99, 10, 11, 9], "EC:1.1.1.1"),
            peptides(5, LACHNO, [HALLII], [100, 101, 99, 60, 61, 59], "EC:1.1.1.2")
        ] }
    ])("counts the changes: $counts", async ({ counts, all }) => {
        const page = await openReport(studyOf(...all()));
        expect(facts(page).map(fact => Number(fact.split(": ")[1]))).toEqual(counts);
    });

    it("tells how much the typical peptide changes when one large peptide hides it", async () => {
        const page = await openReport(studyOf(
            peptides(5, OSCILLO, [PRAUSNITZII], [20, 21, 19, 40, 41, 39], "EC:9.9.9.9"),
            peptides(1, OSCILLO, [PRAUSNITZII], [150, 151, 149, 160, 161, 159], "EC:9.9.9.9")
        ));

        expect(changes(page)[0][1]).toBe("4.0% → 5.7%1.4 times more, clear");
        await toggleDetails(page, "9.9.9.9");
        expect(details(page)[0]).toContain("The typical peptide2 times more");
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
        expect(details(page)[0]).toContain("Nearly all of the pathway Sugar for later (Pathway map1) is this one enzyme here.");
        expect(text(page.get(".changes-card__table th .study-table__note"))).toBe("Enzyme 9.9.9.1");

        // The numbers in the file are those of the pathway
        const { rows } = await downloadTable(page, "changes");
        expect(rows.map(row => row.slice(1, 3))).toEqual([["Sugar for later", "Pathway map1"]]);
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

            await page.get("[aria-label='Next changes']").trigger("click");
            expect(changes(page).map(([name]) => name)).toEqual([4, 3, 2, 1].map(i => `9.9.8.${i}`));
        });

        it("can show one direction", async () => {
            const page = await openReport(many());

            await choose(page, "Less");
            expect(changes(page)).toHaveLength(6);
            // The list is short now, and the user can still search
            expect(page.find("[aria-label='Find a change by a function, family or species']").exists()).toBe(true);
            expect(changes(page).every(([, size]) => size.includes("less"))).toBe(true);
            await choose(page, "More");
            expect(changes(page).every(([, size]) => size.includes("more"))).toBe(true);
        });

        it.each([["enzyme 9.9.8.12", 1], ["oscillo", 8], ["f. praus", 8], ["nothing", 0]])("finds changes with %j", async (query, count) => {
            const page = await openReport(many());

            await type(page, "Find a change by a function, family or species", query);

            expect(changes(page)).toHaveLength(count);
            expect(card(page, "changes").find(".card-message").exists()).toBe(count === 0);
        });
    });

    it("says so when nothing goes in the chosen direction", async () => {
        const page = await openReport(studyOf(up()));

        await choose(page, "Less");

        expect(changes(page)).toEqual([]);
        expect(card(page, "changes").get(".card-message").text()).toBe("No function goes down clearly.");
    });

    it("saves every name of every change, with a number for the names of the same proteins", async () => {
        const page = await openReport(studyOf(down(), up()));

        const { filename, header, rows } = await downloadTable(page, "changes");
        expect(filename).toBe("unipept_changes.tsv");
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

        expect(answer(page)).toContain("No clear changes inside the families. That does not mean that nothing changes.");
        expect(answer(page)).not.toContain("Below is everything");
        expect(page.find("#changes").exists()).toBe(false);
        // There is not one function, so there is nothing to look up either
        expect(page.find("#functions").exists()).toBe(false);
    });

    it("gives no answer about groups that are too small", async () => {
        const page = await openReport(studyOf(up()), 2);

        expect(answer(page)).toBe("The groups are too small to tell which changes are clear. "
            + "That needs at least three samples in each group.");
        expect(page.find("#changes").exists()).toBe(false);
        expect(functionTitles(page)).toEqual(["Enzymes", expect.stringContaining("Part of all microbes"), "How much"]);
        expect(functions(page)).toEqual([["9.9.9.9", "Enzyme 9.9.9.9", "0.84% → 4.2%5 times more"]]);
        await toggleDetails(page, "9.9.9.9");
        expect(details(page)[0]).not.toMatch(/clear|test/);
        expect((await downloadTable(page, "functions")).header).not.toContain("Inside the families");
    });

    describe("all functions", () => {
        /** Too little of it to test, and as much in both groups. */
        const rare = () => peptides(1, LACHNO, [HALLII], [2, 2, 2, 2, 2, 2], "EC:9.9.9.1");
        const steady = () => peptides(6, LACHNO, [HALLII], [50, 51, 49, 50, 49, 51], "EC:1.1.1.1");
        const many = () => Array.from({ length: 12 }, (_, i) =>
            peptides(1, LACHNO, [HALLII], Array(6).fill(12 - i), `EC:4.4.4.${i + 1}`));

        it("has those that change, those that do not, and those with too little to test", async () => {
            const page = await openReport(studyOf(down(), steady(), rare()));

            expect(functions(page)).toEqual([
                ["formate C-acetyltransferase", "Enzyme 2.3.1.54", expect.stringContaining("8.9% → 0.97%"), "Clear in Lachnospiraceae"],
                ["1.1.1.1", "Enzyme 1.1.1.1", "2.2% → 2.4%1.1 times more, not clear", "Not clear in Lachnospiraceae"],
                ["sugar store enzyme", "Enzyme 9.9.9.1", expect.stringContaining("→"), "Too little to test"]
            ]);
        });

        it("says for every family how much of its protein it is, and whether that changes", async () => {
            const page = await openReport(studyOf(
                steady(), peptides(1, OSCILLO, [PRAUSNITZII], [1, 1, 1, 1, 1, 1], "EC:1.1.1.1"), disappearing(1),
                peptides(6, 1, [], [90, 90, 90, 1, 1, 1], "EC:1.1.1.1"), peptides(1, 0, [], [900, 900, 900, 900, 900, 900], "EC:9.9.9.1")
            ));

            await toggleDetails(page, "1.1.1.1");
            const [opened] = details(page);
            expect(opened).toContain("How much is there?");
            expect(opened).toContain("Part of all microbes, with 13 peptides.");
            expect(opened).toMatch(/Family 1.*not compared: the family itself changes too much/);
            expect(opened).toMatch(/Lachnospiraceae.*not clear/);
            expect(opened).toMatch(/Oscillospiraceae.*too little to test/);

            await toggleDetails(page, "sugar store enzyme");
            expect(details(page)).toHaveLength(1);
            expect(details(page)[0]).toContain("We do not know the family of these peptides.");
        });

        it("says that it is not compared when all its families change too much", async () => {
            const page = await openReport(studyOf(steady(), disappearing(1), peptides(6, 1, [], [90, 90, 90, 1, 1, 1], "EC:9.9.9.1")));

            expect(functions(page).map(row => [row[0], row.at(-1)])).toEqual([
                ["sugar store enzyme", "Not compared"], ["1.1.1.1", "Not clear in Lachnospiraceae"]
            ]);
            expect(answer(page)).toBe("No clear changes inside the families. "
                + "But all microbes together have clearly more or less of 2 enzymes: see “All functions”.");
            expect(notCompared(page)[0]).toContain("What that does to all microbes together is in “All functions”.");
        });

        it("starts with the clear changes, also when others are larger", async () => {
            const page = await openReport(studyOf(
                peptides(6, LACHNO, [HALLII], Array(6).fill(500), "EC:1.1.1.1"), disappearing(1),
                peptides(6, 1, [], [90, 90, 90, 1, 1, 1], "EC:9.9.9.1")
            ));
            expect(functions(page).map(row => [row[0], /(not )?clear$/.exec(row[2])![0]]))
                .toEqual([["sugar store enzyme", "clear"], ["1.1.1.1", "not clear"]]);
        });

        it("shows what changes in all microbes together, the largest change first", async () => {
            const page = await openReport(studyOf(
                steady(), rare(), disappearing(1), peptides(6, 1, [], [90, 90, 90, 1, 1, 1], "EC:9.9.9.1"),
                peptides(6, 1, [], [190, 190, 190, 1, 1, 1], "EC:9.9.9.2")
            ));
            const result = () => text(card(page, "functions").get(".report-card__result"));
            expect(result()).toBe("In all microbes together, 3 enzymes change clearly. The largest change first");

            expect(functions(page).map(([name]) => name)).toEqual(["9.9.9.2", "sugar store enzyme", "1.1.1.1"]);

            await choose(page, "Less");
            expect(functions(page).map(row => [row[0], row[2]])).toEqual([
                ["9.9.9.2", expect.stringMatching(/ times less, clear$/)], ["sugar store enzyme", expect.stringMatching(/ times less, clear$/)]
            ]);
            await toggleDetails(page, "9.9.9.2");
            expect(details(page)[0]).toMatch(/Can it be chance\?Probably not: it is a clear change.*Corrected for 3 enzymes/);
            expect(details(page)[0]).toContain("The test is whether it changes more than 1.2 times.");

            // A family disappears, so the others are a larger part
            await choose(page, "More");
            expect(functions(page).map(([name]) => name)).toEqual(["1.1.1.1"]);
        });

        it("does not call a small but steady change chance", async () => {
            const page = await openReport(studyOf(
                peptides(6, LACHNO, [HALLII], [100, 100.5, 99.5, 115, 115.5, 114.5], "EC:1.1.1.1"),
                peptides(60, LACHNO, [HALLII], Array(6).fill(500))
            ));

            await toggleDetails(page, "1.1.1.1");
            expect(details(page)[0]).toMatch(/Can it be chance\?Perhaps: it may change 1\.2 times or less.*When it really changes 1\.2 times, chance gives this in/);
        });

        it("tells what it did not find in one direction", async () => {
            const lower = Array.from({ length: 11 }, (_, i) =>
                peptides(1, LACHNO, [HALLII], [900, 910, 890, 9, 10, 8], `EC:4.4.4.${i + 1}`));
            const page = await openReport(studyOf(...lower, steady(), peptides(60, LACHNO, [HALLII], Array(6).fill(500))));

            await choose(card(page, "functions"), "Less");
            await type(page, "Find an enzyme by its name or number", "1.1.1.1");
            expect(text(card(page, "functions").get(".card-message")))
                .toBe("No enzyme that goes down clearly matches “1.1.1.1”.");
        });

        it("says that nothing goes down", async () => {
            const page = await openReport(studyOf(steady(), up(), peptides(60, LACHNO, [HALLII], Array(6).fill(500))));

            await choose(card(page, "functions"), "Less");
            expect(text(card(page, "functions").get(".card-message"))).toBe("No enzyme goes down clearly.");
        });

        it("tells when the peptides of a family go another way than their sum", async () => {
            const page = await openReport(studyOf(
                peptides(5, OSCILLO, [PRAUSNITZII], [20, 21, 19, 40, 41, 39], "EC:9.9.9.9"),
                peptides(1, OSCILLO, [PRAUSNITZII], [900, 901, 899, 160, 161, 159], "EC:9.9.9.9")
            ));

            await toggleDetails(page, "9.9.9.9");
            expect(details(page)[0]).toContain("not clear: the peptides do not agree");
        });

        it("has nothing to save until the names are there", async () => {
            let done = () => {};
            const lookUp = vi.mocked(useOntologyStore().updateGoOntology);
            const page = await openReport(studyOf(down(), steady()));
            lookUp.mockImplementation(() => new Promise(resolve => done = resolve));
            const canSave = () => card(page, "functions").find("button[aria-label='Download the table']").exists();
            expect(canSave()).toBe(true);

            await choose(page, "GO terms");
            expect(text(card(page, "functions").get("[role=status]"))).toBe("Looking up the names…");
            expect(canSave()).toBe(false);

            done();
            await flushPromises();
            expect(canSave()).toBe(true);
        });

        it("finds one by its name or number, also on another page, and says when it is not there", async () => {
            const page = await openReport(studyOf(steady(), rare(), ...many()));
            const find = (search: string) => type(page, "Find an enzyme by its name or number", search);
            expect(functions(page)).toHaveLength(10);
            expect(card(page, "functions").get(".list-pager").text()).toContain("14 enzymes");

            for (const search of ["sugar store", "9.9.9.1", "EC 9.9.9.1", "ec:9.9.9.1"]) {
                await find(search);
                expect(functions(page).map(([name]) => name)).toEqual(["sugar store enzyme"]);
            }
            await find("2.7.1.11");
            expect(functions(page)).toEqual([]);
            expect(text(card(page, "functions").get(".card-message")))
                .toBe("No enzyme in the microbes of these samples matches “2.7.1.11”.");
        });

        it("saves those of all pages", async () => {
            const page = await openReport(studyOf(steady(), rare(), ...many()));

            const { rows } = await downloadTable(page, "functions");
            expect(rows).toHaveLength(14);
        });

        it("shows another kind, and saves what is found", async () => {
            const page = await openReport(studyOf(down(), steady()));

            await choose(page, "GO terms");
            // One is seen at once
            expect(card(page, "functions").find("input").exists()).toBe(false);
            expect(functions(page).map(([name, code]) => [name, code]))
                .toEqual([["formate C-acetyltransferase activity", "GO term GO:0008861"]]);

            const { filename, header, rows } = await downloadTable(page, "functions");
            expect(filename).toBe("unipept_functions_GO.tsv");
            expect(header.slice(0, 6)).toEqual(["Name", "Code", "Peptides", "Part of all microbes in Healthy",
                "Part of all microbes in Ill", "Change of the typical sample (log2)"]);
            expect(rows.map(row => [...row.slice(0, 3), row[header.indexOf("Inside the families")]])).toEqual([
                ["formate C-acetyltransferase activity", "GO term GO:0008861", "6", "Clear in Lachnospiraceae"]
            ]);
        });
    });
});
