// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import mountComponent, { choose, chooseIn, focused, openedDetails, type Page, toggleDetails } from "../../../../../tests/unit/mountComponent";
import { noOtherRanks } from "../../../../../tests/unit/noOtherRanks";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { Study } from "@/logic/processors/study/StudyAnalysis";
import { compareStudy } from "@/logic/processors/study/StudyComparison";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useOntologyStore from "@/store/OntologyStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import WhoIsTherePage from "./WhoIsTherePage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: {} }, { path: "/study", name: "mpaStudy", component: {} },
        { path: "/who", name: "mpaStudyWho", component: {} }]
});

const PRAUSNITZII = 853, INTESTINALIS = 166486, HALLII = 39488, HUMAN = 9606;
const OSCILLO = 216572, LACHNO = 186803, BACTEROIDACEAE = 815;
const TAXA: Record<number, [name: string, family?: number]> = {
    [PRAUSNITZII]: ["Faecalibacterium prausnitzii", OSCILLO],
    [INTESTINALIS]: ["Roseburia intestinalis", LACHNO],
    [HALLII]: ["Anaerobutyricum hallii", LACHNO],
    [HUMAN]: ["Homo sapiens", 9604],
    [9604]: ["Hominidae"], [216851]: ["Faecalibacterium"], [186802]: ["Eubacteriales"],
    [OSCILLO]: ["Oscillospiraceae"], [LACHNO]: ["Lachnospiraceae"], [BACTEROIDACEAE]: ["Bacteroidaceae"]
};

const FAECALIBACTERIUM = 216851, EUBACTERIALES = 186802;
/** The ranks between the species and the family, and above the family. */
const OTHER: Record<number, Partial<Record<string, number>>> = {
    [PRAUSNITZII]: { genus: FAECALIBACTERIUM }, [OSCILLO]: { order: EUBACTERIALES }, [LACHNO]: { order: EUBACTERIALES }
};

type Rows = Record<number, number[]>;
const addUp = (rows: number[][]) => Float64Array.from(rows[0], (_, i) => rows.reduce((sum, row) => sum + row[i], 0));
/** A study with these species, and families with these amounts on top of those of their species. */
const studyOf = (species: Rows, families: Rows = {}, ownPeptides: Record<number, number> = {}): Study => {
    const rows = Object.entries(species).map(([id, row]) => [Number(id), row] as const);
    const microbes = rows.filter(([id]) => id !== HUMAN).map(([, row]) => row).concat(Object.values(families));
    const familyIds = [...new Set([...rows.map(([id]) => TAXA[id][1]!), ...Object.keys(families).map(Number)])];
    const totals = addUp([...rows.map(([, row]) => row), ...Object.values(families)]);
    return {
        peptides: [{ sequence: "AALTER", species: [], family: 0, annotations: [], amounts: totals }],
        nearMisses: new Map(),
        species: new Map(rows.map(([id, row]) => [id, new Float64Array(row)])),
        families: new Map(familyIds.map(family => [family, addUp([
            ...rows.filter(([id]) => TAXA[id][1] === family).map(([, row]) => row),
            families[family] ?? totals.map(() => 0) as unknown as number[]
        ])])),
        otherRanks: noOtherRanks(), ownPeptides: new Map(rows.map(([id]) => [id, ownPeptides[id] ?? 200])),
        animalsAndPlants: new Set([HUMAN, 9604]),
        totals,
        measured: totals,
        microbes: microbes.length > 0 ? addUp(microbes) : totals.map(() => 0)
    };
};

/** Of all microbes, F. prausnitzii goes from 40% to 70%, R. intestinalis stays, and A. hallii goes from 40% to 10%. */
const study = studyOf({
    [INTESTINALIS]: [200, 210, 190, 200, 205, 195],
    [HUMAN]: [1000, 1000, 1000, 250, 250, 250],
    [HALLII]: [400, 390, 410, 100, 105, 95],
    [PRAUSNITZII]: [400, 400, 400, 700, 690, 710]
}, {}, { [HALLII]: 21, [INTESTINALIS]: 1 });

/** The page of a project with two groups of this many samples, after the report is made. */
const openReport = async (result: Study, [first, second] = [3, 3]) => {
    const project = useProjectAnalysisStore();
    project.setName("Gut");
    for (const [name, samples] of [["Healthy", first], ["Ill", second]] as const) {
        const group = project.addGroup(name);
        for (let i = 1; i <= samples; i++) {
            project.addAnalysis(group, `${name} ${i}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    }
    const { page } = await mountComponent(WhoIsTherePage, {}, {}, [router]);
    await makeReport(page, result);
    return page;
};
const makeReport = async (page: Page, result: Study) => {
    const make = page.findAll("button").find(button => button.text() === "Make the report")!;
    (make.element as HTMLElement).focus();
    await make.trigger("click");
    FakeWorker.started.at(-1)!.answer(result);
    await flushPromises();
    const comparing = FakeWorker.started[1];
    comparing?.answer(compareStudy(comparing.received as Parameters<typeof compareStudy>[0]));
    await flushPromises();
};
const text = (element: { text: () => string }) => element.text().replace(/[\s\u2009]+/g, " ");
const card = (page: Page, id: string) => page.findAll(".report-card").find(element => element.find(`#${id}`).exists())!;
const rows = (page: Page, id: string) => card(page, id).findAll("tbody > tr")
    .filter(row => !row.find(".detail-columns").exists())
    .map(row => row.findAll("th, td:not(.details-row__toggle)").map(text));
/** The details that are open. */
const details = (page: Page) => page.get(".detail-columns");
/** What the marks and colours in the card of the microbes mean. */
const legend = (page: Page) => card(page, "microbes").get(".card-legend").findAll("li").map(text);
const chooseRank = async (page: Page, rank: string) => {
    await chooseIn(page, "Rank", rank);
    await vi.waitFor(() => expect(card(page, "microbes").get("thead th").text()).toBe(rank));
};
const click = async (page: Page, name: string) => {
    await page.findAll("button").find(button => button.text() === name)!.trigger("click");
    await flushPromises();
};

describe("WhoIsTherePage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        resetFakes();
        const ontology = useOntologyStore();
        vi.spyOn(ontology, "updateNcbiOntology").mockImplementation(async ids => ids.forEach(id =>
            ontology.ncbiOntology.set(id, {
                id,
                name: TAXA[id]?.[0] ?? `Species ${id}`,
                rank: "species",
                lineage: Object.values(NcbiRank).map(rank =>
                    rank === NcbiRank.Family ? TAXA[id]?.[1] ?? 0 : OTHER[id]?.[rank] ?? 0)
            })));
    });

    it("answers which species gain and lose most, as a part of all microbes", async () => {
        const page = await openReport(study);

        expect(focused()).toBe("Who is there?");
        expect(text(page.get(".study-page__context"))).toBe(
            "Gut:Healthy 3 samplescompared withIll 3 samples Change the groups");
        expect(text(page.get(".study-page__answer"))).toBe("3 species and 2 families. "
            + "F. prausnitzii gains most, from 40% to 70% of all microbes. A. hallii loses most, from 40% to 10%.");
        expect(rows(page, "microbes")).toEqual([
            ["Faecalibacterium prausnitziiOscillospiraceae", "40% → 70%1.7 times more, clear"],
            ["Anaerobutyricum halliiLachnospiraceae", "40% → 10%4 times less, clear"],
            ["Roseburia intestinalisLachnospiraceae", "20% → 20%about the same, not clear"]
        ]);
    });

    it.each([
        { second: 0, answer: "A. hallii disappears, from 50% to 0% of all microbes." },
        { second: 50, answer: "A. hallii almost disappears, from 50% to 5.0% of all microbes." }
    ])("tells what becomes of a species that is lost: $answer", async ({ second, answer }) => {
        const rest = 1000 - second;
        const page = await openReport(studyOf({
            [HALLII]: [500, 490, 510, second, second, second], [PRAUSNITZII]: [500, 510, 490, rest * 0.6, rest * 0.6, rest * 0.6],
            [INTESTINALIS]: [0, 0, 0, 0, 0, 0]
        }, { [BACTEROIDACEAE]: [0, 0, 0, rest * 0.4, rest * 0.4, rest * 0.4] }));

        // The species without peptides in these samples does not count
        expect(text(page.get(".study-page__answer"))).toBe(`2 species and 3 families. ${answer}`);
    });

    it("tells that a species is new, and gives a name without a genus and species in full", async () => {
        TAXA[1001] = ["Prevotella sp. CAG:1031", BACTEROIDACEAE];
        const page = await openReport(studyOf({
            [PRAUSNITZII]: [1000, 1000, 1000, 700, 700, 700], [1001]: [0, 0, 0, 300, 310, 290]
        }));

        expect(text(page.get(".study-page__answer")))
            .toContain("Prevotella sp. CAG:1031 is new, from 0% to 30% of all microbes.");
    });

    it("shows what every sample is made of", async () => {
        const page = await openReport(study);

        const bars = page.findAll(".sample-bars [role=img]").map(bar => bar.attributes("aria-label"));
        expect(bars).toHaveLength(6);
        expect(bars[0]).toBe("Healthy 1: Faecalibacterium prausnitzii 40%, Anaerobutyricum hallii 40%, "
            + "Roseburia intestinalis 20%");
        expect(legend(page)).toEqual(["Healthy", "Ill", "F. prausnitzii", "A. hallii", "R. intestinalis"]);
        expect(page.findAll(".sample-bars__name .group-mark").map(mark => mark.classes("group-mark--second")))
            .toEqual([false, false, false, true, true, true]);

        await choose(page, "Heatmap");
        await vi.waitFor(() => expect(card(page, "microbes").find(".sample-heatmap").exists()).toBe(true));
        expect(legend(page)).toEqual(["Healthy", "Ill"]);
        // The same shares as in the bars
        expect(card(page, "microbes").findAll(".sample-heatmap tbody tr").map(text)).toEqual([
            "Faecalibacterium prausnitzii40%40%40%70%69%71%",
            "Anaerobutyricum hallii40%39%41%10%11%9.5%",
            "Roseburia intestinalis20%21%19%20%21%20%"
        ]);
        expect(card(page, "microbes").findAll(".sample-heatmap em")).toHaveLength(3);
    });

    it("shows apart how much of every sample comes from animals and plants", async () => {
        const page = await openReport(study);

        expect(text(card(page, "animals-and-plants"))).toContain("Part of the whole sample");
        expect(rows(page, "animals-and-plants")).toEqual([
            ["All microbes", "50%", "50%", "50%", "80%", "80%", "80%"],
            ["Homo sapiens", "50%", "50%", "50%", "20%", "20%", "20%"]
        ]);
        expect(card(page, "animals-and-plants").findAll("em").map(name => name.text())).toEqual(["Homo sapiens"]);
    });

    it("has no card for animals and plants when there are none", async () => {
        const page = await openReport(studyOf({ [PRAUSNITZII]: [100, 100, 100, 100, 100, 100] }));
        expect(page.findAll(".report-card h2").map(title => title.text())).toEqual(["Microbes"]);
    });

    it("tells more about the species that the user chooses", async () => {
        const page = await openReport(study);
        expect(openedDetails(page)).toEqual([]);

        await toggleDetails(page, "Faecalibacterium prausnitzii");
        expect(openedDetails(page)).toEqual(["Faecalibacterium prausnitzii"]);
        expect(text(details(page))).toContain("200 peptides match only this species.");
        expect(text(details(page))).toContain("We tested 3 species at once.");

        await toggleDetails(page, "Roseburia intestinalis");
        expect(openedDetails(page)).toEqual(["Roseburia intestinalis"]);
        expect(text(details(page))).toContain(
            "1 peptide matches only this species. What it can be: cannot be told apart from a close relative.");

        await toggleDetails(page, "Roseburia intestinalis");
        expect(openedDetails(page)).toEqual([]);
        expect(page.find(".detail-columns").exists()).toBe(false);
    });

    it("shows the families, with their species", async () => {
        const page = await openReport(study);

        await chooseRank(page, "Family");
        expect(openedDetails(page)).toEqual([]);
        const bars = page.findAll(".sample-bars [role=img]").map(bar => bar.attributes("aria-label"));
        expect(bars[0]).toBe("Healthy 1: Oscillospiraceae 40%, Lachnospiraceae 60%");
        expect(text(card(page, "microbes"))).toContain("A family also has the peptides that its species share.");

        await toggleDetails(page, "Lachnospiraceae");
        expect(text(details(page))).toContain("Its species");
        expect(details(page).findAll(".share-list li").map(text)).toEqual(["A. hallii 40% → 10%", "R. intestinalis 20% → 20%"]);
        expect(details(page).findAll("li em")).toHaveLength(2);
        expect(text(details(page))).toContain("We tested 2 families at once.");
    });

    it("shows the genera and the orders, and looks up their names when the user asks for them", async () => {
        const own = Float64Array.of(400, 400, 400, 700, 690, 710);
        const result = {
            ...study,
            otherRanks: {
                ...noOtherRanks(),
                genus: new Map([[FAECALIBACTERIUM, own]]), order: new Map([[EUBACTERIALES, study.microbes]])
            }
        };
        const page = await openReport(result);
        const lookUp = vi.mocked(useOntologyStore().updateNcbiOntology);
        expect(lookUp.mock.calls.flatMap(([ids]) => ids)).not.toContain(FAECALIBACTERIUM);

        await chooseRank(page, "Genus");
        expect(rows(page, "microbes")).toEqual([["Faecalibacterium", "40% → 70%1.7 times more, clear"]]);
        expect(lookUp.mock.calls.flatMap(([ids]) => ids)).not.toContain(EUBACTERIALES);
        expect(legend(page).at(-1)).toBe("Genus unknown");
        await toggleDetails(page, "Faecalibacterium");
        expect(text(details(page))).toContain("Its species");
        expect(details(page).findAll(".share-list li").map(text)).toEqual(["F. prausnitzii 40% → 70%"]);
        expect(text(details(page))).toContain("We tested 1 genus at once.");

        await chooseRank(page, "Order");
        expect(text(card(page, "microbes"))).toContain("An order also has the peptides that its families share.");
        await toggleDetails(page, "Eubacteriales");
        expect(text(details(page))).toContain("Its families");
        expect(details(page).findAll(".share-list li").map(text)).toEqual(["Oscillospiraceae 40% → 70%", "Lachnospiraceae 60% → 30%"]);

        await chooseIn(page, "Rank", "Class");
        await vi.waitFor(() => expect(text(card(page, "microbes"))).toContain("We do not know the class of any microbe."));
        expect(card(page, "microbes").find("table").exists()).toBe(false);
    });

    it("explains that two families cannot tell which of them grew", async () => {
        const page = await openReport(study);
        await chooseRank(page, "Family");

        expect(text(card(page, "microbes"))).toContain(
            "Next to Lachnospiraceae, Oscillospiraceae became 3.5 times larger. That is clear. But did it grow");
        expect(rows(page, "microbes")).toEqual([
            ["Oscillospiraceae", "40% → 70%1.7 times more, clear"],
            ["Lachnospiraceae", "60% → 30%2 times less, clear"]
        ]);
    });

    it("compares each of more families with the one in the middle", async () => {
        const page = await openReport(studyOf(
            { [PRAUSNITZII]: [100, 110, 90, 800, 790, 810], [INTESTINALIS]: [300, 290, 310, 66, 68, 65] },
            { [BACTEROIDACEAE]: [600, 600, 600, 134, 140, 128] }
        ));

        expect(page.get(".sample-bars [role=img]").attributes("aria-label")).toContain("Species unknown 60%");
        await chooseRank(page, "Family");
        expect(rows(page, "microbes").map(([name, , middle]) => [name, middle])).toEqual([
            ["Oscillospiraceae", "more than 10 times more"],
            ["Bacteroidaceae", "about the same, not clear"],
            ["Lachnospiraceae", "about the same, not clear"]
        ]);

        await toggleDetails(page, "Bacteroidaceae");
        expect(text(details(page))).toContain("We see this family, but not which of its species there are.");
        expect(text(card(page, "microbes"))).not.toContain("did the other one shrink?");
    });

    it("shows the ten largest species first, and gives the smallest ones no colour", async () => {
        const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [1000 + i, Array(6).fill(120 - i)]));
        Object.keys(many).forEach(id => TAXA[Number(id)] = [`Species ${id}`, OSCILLO]);
        const page = await openReport(studyOf(many));
        expect(text(page.get(".study-page__answer"))).toBe("12 species and 1 family. No species changes clearly.");
        expect(legend(page).at(-1)).toBe("Other species");
        expect(rows(page, "microbes")).toHaveLength(10);
        const colors = page.findAll(".taxa-card__color").map(element => element.attributes("style"));
        expect(new Set(colors).size).toBe(9);

        await click(page, "Show all 12 species");
        expect(rows(page, "microbes")).toHaveLength(12);
        await click(page, "Show the 10 largest species");
        expect(rows(page, "microbes")).toHaveLength(10);

        await chooseRank(page, "Family");
        await toggleDetails(page, "Oscillospiraceae");
        expect(details(page).text()).toContain("and 7 smaller ones");
    });

    it("gives no verdict about groups that are too small", async () => {
        const small = await openReport(studyOf({ [HALLII]: [90, 90, 10, 10], [PRAUSNITZII]: [10, 10, 90, 90] }), [2, 2]);
        expect(text(small.get(".study-page__answer"))).toBe(
            "2 species and 2 families. The groups are too small to tell which changes are clear.");
        expect(rows(small, "microbes")[0][1]).toBe("10% → 90%9 times more");
        await toggleDetails(small, "Faecalibacterium prausnitzii");
        expect(text(details(small))).toContain("We cannot tell. That needs at least three samples in each group.");
    });

    it("says so when there is too little of a species to test", async () => {
        const page = await openReport(studyOf({
            [PRAUSNITZII]: [900, 900, 900, 900, 900, 900], [HALLII]: [1, 1, 1, 0, 0, 0]
        }));

        expect(rows(page, "microbes")[1][1]).toBe("0.11% → 0%only in Healthy, too little to test");
        await toggleDetails(page, "Faecalibacterium prausnitzii");
        expect(text(details(page))).toContain("We tested 1 species at once.");
        await toggleDetails(page, "Anaerobutyricum hallii");
        expect(text(details(page))).toContain("There is too little of it in both groups to tell.");
    });

    it("names the samples without microbes", async () => {
        const page = await openReport(studyOf({
            [PRAUSNITZII]: [100, 0, 100, 100, 100, 100], [HUMAN]: [100, 100, 100, 100, 100, 100]
        }));

        expect(page.get(".ui-callout").text()).toContain("Healthy 2: no peptide comes from a microbe.");
        expect(rows(page, "microbes")[0][1]).toContain("67% → 100%");
    });

    it("shows only the animals and plants when nothing comes from a microbe", async () => {
        const page = await openReport(studyOf({ [HUMAN]: [100, 100, 100, 100, 100, 100] }));

        expect(page.get(".ui-callout").text()).toContain("Healthy 1, Healthy 2, Healthy 3, Ill 1, Ill 2, Ill 3:");
        expect(page.findAll(".report-card h2").map(title => title.text())).toEqual(["Animals and plants"]);
        expect(rows(page, "animals-and-plants")[0]).toEqual(["All microbes", ...Array(6).fill("0%")]);
    });

    it("tells about families when no species is known", async () => {
        const known = studyOf({}, { [OSCILLO]: [100, 100, 100, 700, 690, 710], [LACHNO]: [900, 890, 910, 300, 310, 290] });
        const hominidae = new Float64Array([1000, 1000, 1000, 1000, 1000, 1000]);
        const page = await openReport({
            ...known, families: new Map([...known.families, [9604, hominidae]]), totals: addUp([known.microbes, hominidae].map(row => [...row]))
        });

        expect(text(page.get(".study-page__answer"))).toBe("No species and 2 families. "
            + "Oscillospiraceae gains most, from 10% to 70% of all microbes. Lachnospiraceae loses most, from 90% to 30%.");
        expect(rows(page, "microbes").map(([name]) => name)).toEqual(["Lachnospiraceae", "Oscillospiraceae"]);
        expect(rows(page, "animals-and-plants")[1]).toEqual(["Hominidae", ...Array(6).fill("50%")]);
        expect(card(page, "animals-and-plants").find("em").exists()).toBe(false);

        await chooseIn(page, "Rank", "Species");
        await vi.waitFor(() => expect(text(card(page, "microbes")))
            .toContain("No microbe has enough peptides of its own to tell its species. Choose a higher rank."));
        expect(page.get(".sample-bars [role=img]").attributes("aria-label")).toBe("Healthy 1: Species unknown 100%");
    });

    it("marks the clear changes only", async () => {
        const page = await openReport(study);
        const marks = () => card(page, "microbes").findAll("tbody > tr:first-child").map(row =>
            row.findAll(".change-mark").map(mark => mark.classes().at(-1)));

        expect(marks()).toEqual([["change-mark--more"], ["change-mark--less"], []]);
        await chooseRank(page, "Family");
        expect(marks()).toEqual([["change-mark--more"], ["change-mark--less"]]);
    });

    it("leads to the choice of the groups when there is only one", async () => {
        const project = useProjectAnalysisStore();
        project.addAnalysis(project.addGroup("Healthy"), "Healthy 1", "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        const { page } = await mountComponent(WhoIsTherePage, {}, {}, [router]);

        expect(page.text()).toContain("This page compares two groups of samples.");
        expect(page.get("a[href='/study']").text()).toBe("Choose what to compare");
    });
});
