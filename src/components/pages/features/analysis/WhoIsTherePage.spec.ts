// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { flushPromises } from "@vue/test-utils";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import mountComponent, {
    choose, chooseIn, facts, focused, openedDetails, type Page, toggleDetails, type
} from "../../../../../tests/unit/mountComponent";
import { shareRows } from "../../../../../tests/unit/studyReport";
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
        peptides: [
            { sequence: "AALTER", species: [], family: 0, annotations: [], isAnimalOrPlant: false, amounts: totals },
            ...Object.entries(families).map(([family, row]) => (
                { sequence: "MDGTEYIIVK", species: [], family: Number(family), annotations: [], isAnimalOrPlant: false, amounts: new Float64Array(row) }))
        ],
        nearMisses: new Map(),
        species: new Map(rows.map(([id, row]) => [id, new Float64Array(row)])),
        families: new Map(familyIds.map(family => [family, addUp([
            ...rows.filter(([id]) => TAXA[id][1] === family).map(([, row]) => row),
            families[family] ?? totals.map(() => 0) as unknown as number[]
        ])])),
        otherRanks: noOtherRanks(), otherRanksOfAll: noOtherRanks(), higherTaxa: new Map(), ownPeptides: new Map(rows.map(([id]) => [id, ownPeptides[id] ?? 200])),
        animalsAndPlants: new Set([HUMAN, 9604]),
        totals,
        measured: totals.map(total => 1.25 * total),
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
const openReport = async (result: Study, [first, second] = [3, 3], nameOf = (group: string, i: number) => `${group} ${i}`) => {
    const project = useProjectAnalysisStore();
    project.setName("Gut");
    for (const [name, samples] of [["Healthy", first], ["Ill", second]] as const) {
        const group = project.addGroup(name);
        for (let i = 1; i <= samples; i++) {
            project.addAnalysis(group, nameOf(name, i), "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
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
    afterEach(() => {
        vi.restoreAllMocks();
    });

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
        expect(facts(page)).toEqual([
            "Species: 3", "Families: 2", "Gains most: F. prausnitzii 40% → 70%", "Loses most: A. hallii 40% → 10%"
        ]);
        expect(page.findAll(".study-facts em").map(name => name.text())).toEqual(["F. prausnitzii", "A. hallii"]);
        expect(page.find(".study-page__answer:not(:empty)").exists()).toBe(false);
        expect(rows(page, "microbes")).toEqual([
            ["Faecalibacterium prausnitziiOscillospiraceae", "40% → 70%1.7 times more, clear"],
            ["Anaerobutyricum halliiLachnospiraceae", "40% → 10%4 times less, clear"],
            ["Roseburia intestinalisLachnospiraceae", "20% → 20%about the same, not clear"]
        ]);
    });

    it.each([
        { second: 0, fact: "Disappears: A. hallii 50% → 0%", unknown: "Species not known: 0% → 40%" },
        { second: 50, fact: "Almost disappears: A. hallii 50% → 5.0%", unknown: "Species not known: 0% → 38%" }
    ])("tells what becomes of a species that is lost: $fact", async ({ second, fact, unknown }) => {
        const rest = 1000 - second;
        const page = await openReport(studyOf({
            [HALLII]: [500, 490, 510, second, second, second], [PRAUSNITZII]: [500, 510, 490, rest * 0.6, rest * 0.6, rest * 0.6],
            [INTESTINALIS]: [0, 0, 0, 0, 0, 0]
        }, { [BACTEROIDACEAE]: [0, 0, 0, rest * 0.4, rest * 0.4, rest * 0.4] }));

        // The species without peptides in these samples does not count
        expect(facts(page)).toEqual(["Species: 2", "Families: 3", fact, unknown]);
    });

    it("tells that a species is new, and gives a name without a genus and species in full", async () => {
        TAXA[1001] = ["Prevotella sp. CAG:1031", BACTEROIDACEAE];
        const page = await openReport(studyOf({
            [PRAUSNITZII]: [1000, 1000, 1000, 700, 700, 700], [1001]: [0, 0, 0, 300, 310, 290]
        }));

        expect(facts(page)).toContain("Is new: Prevotella sp. CAG:1031 0% → 30%");
    });

    it("shows what every sample is made of", async () => {
        const page = await openReport(study);

        const bars = card(page, "microbes").findAll(".stacked-bars [role=img]").map(bar => bar.attributes("aria-label"));
        expect(bars).toHaveLength(6);
        expect(bars[0]).toBe("Healthy 1: Faecalibacterium prausnitzii 40%, Anaerobutyricum hallii 40%, "
            + "Roseburia intestinalis 20%");
        expect(legend(page)).toEqual(["Healthy", "Ill", "F. prausnitzii", "A. hallii", "R. intestinalis"]);
        expect(card(page, "microbes").findAll(".stacked-bars .sample-name .group-mark").map(mark => mark.classes("group-mark--second")))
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
        // The names beside the box that scrolls are in the order of the rows
        expect(card(page, "microbes").findAll(".sample-heatmap__names em").map(text)).toEqual([
            "Faecalibacterium prausnitzii", "Anaerobutyricum hallii", "Roseburia intestinalis"
        ]);
    });

    it("keeps the names of the samples different when these are long", async () => {
        const page = await openReport(study, [3, 3], (group, i) => `Colon_cells_of_day_12_${group}_${i}`);
        const names = card(page, "microbes").findAll(".stacked-bars .sample-name");
        const inHeatmap = card(page, "animals-and-plants").findAll("thead .sample-name");

        expect(names.map(text)).toEqual(["Healthy_1", "Healthy_2", "Healthy_3", "Ill_1", "Ill_2", "Ill_3"]);
        expect(inHeatmap.map(text)).toEqual(names.map(text));
        expect(names[0].find("[title='Colon_cells_of_day_12_Healthy_1']").exists()).toBe(true);
    });

    it.each([
        { perGroup: 4, uprightNames: 0, thinBars: 0 },
        { perGroup: 6, uprightNames: 12, thinBars: 0 },
        // The bars of the microbes, and of what is known
        { perGroup: 20, uprightNames: 40, thinBars: 2 }
    ])("makes room for the samples when a group has $perGroup", async ({ perGroup, uprightNames, thinBars }) => {
        const inAll = (amount: number) => Array<number>(2 * perGroup).fill(amount);
        const page = await openReport(studyOf({ [PRAUSNITZII]: inAll(600), [HUMAN]: inAll(400) }), [perGroup, perGroup]);

        expect(card(page, "animals-and-plants").findAll("thead .sample-name--upright")).toHaveLength(uprightNames);
        expect(page.findAll(".stacked-bars--thin")).toHaveLength(thinBars);
        // A compact heatmap leaves out all microbes
        const isCompact = thinBars > 0;
        expect(card(page, "animals-and-plants").find(".sample-heatmap--compact").exists()).toBe(isCompact);
        expect(rows(page, "animals-and-plants")).toHaveLength(isCompact ? 1 : 2);
    });

    it("has a compact heatmap for many samples, with the numbers behind its colours", async () => {
        const inAll = (amount: number) => Array<number>(40).fill(amount);
        const page = await openReport(studyOf({ [PRAUSNITZII]: inAll(600), [HUMAN]: [...inAll(40).slice(1), 20] }), [20, 20]);

        // All microbes would make the colours of the others pale
        expect(rows(page, "animals-and-plants").map(([name]) => name)).toEqual(["Homo sapiens"]);
        const animals = card(page, "animals-and-plants");
        expect(animals.get(".card-legend").findAll("li").map(text)).toEqual(["Healthy", "Ill", "0% 6.3%"]);
        const cells = animals.findAll("tbody td");
        expect(cells.map(cell => cell.find(".d-sr-only").exists())).toEqual(Array(40).fill(true));
        expect([cells[0], cells[39]].map(cell => parseInt((cell.element as HTMLElement).style.getPropertyValue("--part"))))
            .toEqual([100, 51]);

        const tooltips = () => page.findAll(".v-tooltip .v-overlay__content").filter(tooltip => tooltip.isVisible()).map(text);
        await cells[39].trigger("mouseenter");
        expect(tooltips()).toEqual(["Homo sapiens in Ill 20: 3.2%"]);
        await cells[39].trigger("mouseleave");
        expect(tooltips()).toEqual([]);

        await choose(page, "Heatmap");
        await vi.waitFor(() => expect(card(page, "microbes").find(".sample-heatmap--compact").exists()).toBe(true));
        expect(legend(page)).toEqual(["Healthy", "Ill", "0% 100%"]);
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

    it("adds what comes from animals and plants that are not known, so that everything is there", async () => {
        const unknown = 500;
        const page = await openReport({ ...study, totals: study.totals.map(total => total + unknown) });

        expect(rows(page, "animals-and-plants").map(([name, first]) => [name, first])).toEqual([
            ["All microbes", "40%"], ["Homo sapiens", "40%"], ["Other animals and plants", "20%"]
        ]);
    });

    it("shows ten animals and plants on a page, below the microbes", async () => {
        const animals = Array.from({ length: 12 }, (_, i) => 2000 + i);
        const result = studyOf({
            [PRAUSNITZII]: Array(6).fill(100), ...Object.fromEntries(animals.map((id, i) => {
                TAXA[id] = [`Animal ${id}`, 9604];
                return [id, Array(6).fill(100 - i)];
            }))
        });
        const page = await openReport({ ...result, animalsAndPlants: new Set([...animals, 9604]) });
        const names = () => rows(page, "animals-and-plants").map(([name]) => name);
        expect(names()).toHaveLength(11);

        await page.get("[aria-label='Next animals and plants']").trigger("click");
        expect(names()).toEqual(["All microbes", "Animal 2010", "Animal 2011"]);
    });

    it("tells how much has a name", async () => {
        const page = await openReport(studyOf({ [HALLII]: [50, 50, 50, 50, 50, 50] }, { [LACHNO]: [50, 50, 50, 150, 150, 150] }));
        const bars = card(page, "known").findAll("[role=img]").map(bar => bar.attributes("aria-label"));

        expect([bars[0], bars[3]]).toEqual([
            "Healthy 1: The species 40%, Only the family 40%, Nothing: no match in UniProtKB 20%",
            "Ill 1: The species 20%, Only the family 60%, Nothing: no match in UniProtKB 20%"
        ]);
        expect(facts(page)).toContain("Species not known: 50% → 75%");
        expect(text(card(page, "known").get(".report-card__footer"))).toContain("Of the families with an unknown species, Lachnospiraceae has the most protein.");
    });

    it("has no card for animals and plants when there are none", async () => {
        const page = await openReport(studyOf({ [PRAUSNITZII]: [100, 100, 100, 100, 100, 100] }));
        expect(page.findAll(".report-card h2").map(title => title.text())).toEqual(["All organisms", "Microbes", "Known and unknown"]);
    });

    it("tells more about the species that the user chooses", async () => {
        const page = await openReport(study);
        expect(openedDetails(page)).toEqual([]);

        await toggleDetails(page, "Faecalibacterium prausnitzii");
        expect(openedDetails(page)).toEqual(["Faecalibacterium prausnitzii"]);
        expect(text(details(page))).toContain("Peptides of this species only200");
        expect(text(details(page))).toContain("Corrected for 3 species");
        expect(text(details(page))).toContain("Can it be chance?Probably not: it is a clear change");

        await toggleDetails(page, "Roseburia intestinalis");
        expect(openedDetails(page)).toEqual(["Roseburia intestinalis"]);
        expect(text(details(page))).toContain(
            "Is it really this species?Cannot be told apart from a close relativePeptides of this species only1");
        expect(text(details(page))).toContain("Can it be chance?Yes, it can");

        await toggleDetails(page, "Roseburia intestinalis");
        expect(openedDetails(page)).toEqual([]);
        expect(page.find(".detail-columns").exists()).toBe(false);
    });

    it("shows the families, with their species", async () => {
        const page = await openReport(study);

        await chooseRank(page, "Family");
        expect(openedDetails(page)).toEqual([]);
        const bars = card(page, "microbes").findAll(".stacked-bars [role=img]").map(bar => bar.attributes("aria-label"));
        expect(bars[0]).toBe("Healthy 1: Oscillospiraceae 40%, Lachnospiraceae 60%");
        expect(text(card(page, "microbes"))).toContain("A family also has the peptides that its species share.");

        await toggleDetails(page, "Lachnospiraceae");
        expect(text(details(page))).toContain("Which species are in it?");
        expect(shareRows(details(page))).toEqual(["A. hallii 40% → 10%", "R. intestinalis 20% → 20%"]);
        expect(details(page).findAll(".share-list em")).toHaveLength(2);
        expect(text(details(page))).toContain("Corrected for 2 families");
    });

    it("shows the genera and the orders", async () => {
        const own = Float64Array.of(400, 400, 400, 700, 690, 710);
        const result = {
            ...study,
            otherRanks: {
                ...noOtherRanks(),
                genus: new Map([[FAECALIBACTERIUM, own]]), order: new Map([[EUBACTERIALES, study.microbes]])
            }
        };
        const page = await openReport(result);
        await chooseRank(page, "Genus");
        expect(rows(page, "microbes")).toEqual([["Faecalibacterium", "40% → 70%1.7 times more, clear"]]);
        expect(legend(page).at(-1)).toBe("Genus unknown");
        await toggleDetails(page, "Faecalibacterium");
        expect(text(details(page))).toContain("Which species are in it?");
        expect(shareRows(details(page))).toEqual(["F. prausnitzii 40% → 70%"]);
        expect(text(details(page))).toContain("Corrected for 1 genus");

        await chooseRank(page, "Order");
        expect(text(card(page, "microbes"))).toContain("An order also has the peptides that its families share.");
        await toggleDetails(page, "Eubacteriales");
        expect(text(details(page))).toContain("Which families are in it?");
        expect(shareRows(details(page))).toEqual(["Oscillospiraceae 40% → 70%", "Lachnospiraceae 60% → 30%"]);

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

        expect(page.get(".stacked-bars [role=img]").attributes("aria-label")).toContain("Species unknown 60%");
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

    it("has the species of the bars on the first page, with the same colours, and the smaller ones without a colour", async () => {
        const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [1000 + i, Array(6).fill(120 - i)]));
        Object.keys(many).forEach(id => TAXA[Number(id)] = [`Species ${id}`, OSCILLO]);
        const page = await openReport(studyOf(many));
        expect(text(page.get(".study-page__answer"))).toBe("No species changes clearly.");
        expect(facts(page)).toEqual(["Species: 12", "Families: 1"]);
        expect(legend(page).at(-1)).toBe("Other species");
        const colors = () => page.findAll(".taxa-card__name .color-mark").map(element => element.attributes("style") ?? "");
        const inBars = page.get(".stacked-bars__bar").findAll("span").map(part => /--ui-taxon-\w+/.exec(part.attributes("style")!)![0]);
        expect(inBars.pop()).toBe("--ui-taxon-other");
        expect(inBars).toHaveLength(8);
        expect(colors().map(color => /--ui-taxon-\w+/.exec(color)?.[0])).toEqual(inBars);
        const species = card(page, "microbes").findAll(".card-legend li:has(.color-mark)").slice(0, 8);
        expect(species.map(item => /--ui-taxon-\w+/.exec(item.get(".color-mark").attributes("style")!)![0])).toEqual(inBars);
        expect(species.every(item => item.find("em").exists())).toBe(true);

        await page.get("[aria-label='Next species']").trigger("click");
        expect(rows(page, "microbes").map(([name]) => name))
            .toEqual([1008, 1009, 1010, 1011].map(id => `Species ${id}Oscillospiraceae`));
        expect(colors()).toEqual(["", "", "", ""]);

        // The heatmap has other colours
        await choose(page, "Heatmap");
        expect(colors()).toEqual([]);
        await choose(page, "Bars");

        await chooseRank(page, "Family");
        await toggleDetails(page, "Oscillospiraceae");
        expect(details(page).text()).toContain("1–5 of 12");
    });

    it("starts with the largest changes, and can start with the largest species", async () => {
        const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [1000 + i, Array(6).fill(1200 - i)]));
        many[1010] = [300, 310, 290, 600, 610, 590];
        many[1011] = [400, 410, 390, 0, 0, 0];
        Object.keys(many).forEach(id => TAXA[Number(id)] = [`Species ${id}`, OSCILLO]);
        const page = await openReport(studyOf(many));
        const first = () => rows(page, "microbes").slice(0, 3).map(([name]) => name.slice(0, 12));
        expect(first()).toEqual(["Species 1011", "Species 1010", "Species 1000"]);

        await choose(page, "Largest first");
        expect(first()).toEqual(["Species 1000", "Species 1001", "Species 1002"]);
    });

    it("shows all organisms as a part of the whole sample, and leads only to the microbes", async () => {
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
        vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
        Object.assign(SVGTransformList.prototype, { consolidate: () => null });
        const EUKARYOTA = 2759, YEAST = 4932;
        Object.assign(TAXA, { [EUKARYOTA]: ["Eukaryota"], [YEAST]: ["Saccharomyces cerevisiae"], 4893: ["Saccharomycetaceae"] });
        TAXA[YEAST][1] = 4893;
        [HUMAN, 9604, YEAST, 4893].forEach(id => OTHER[id] = { domain: EUKARYOTA });
        await useOntologyStore().updateNcbiOntology([EUKARYOTA]);
        const page = await openReport({
            ...studyOf({ [HUMAN]: Array(6).fill(500), [YEAST]: Array(6).fill(300), [PRAUSNITZII]: Array(6).fill(200) }),
            otherRanksOfAll: { ...noOtherRanks(), domain: new Map([[EUKARYOTA, new Float64Array(6).fill(800)]]) }
        });
        const organisms = card(page, "all-organisms");
        const zoomTo = async (name: string) => {
            await page.get("[aria-label='Reset the view']").trigger("click");
            await organisms.findAll(".cell").find(cell => cell.attributes("aria-label")!.startsWith(name))!.trigger("click");
        };
        expect(text(organisms.get(".report-card__footer"))).toContain("leave out the animals and plants");

        await zoomTo("Hominidae");
        expect(text(organisms.get(".all-organisms__chosen"))).toContain("50% → 50%");
        expect(organisms.find(".all-organisms__chosen button").exists()).toBe(false);

        await zoomTo("Eukaryota");
        expect(text(organisms.get(".all-organisms__chosen"))).toContain("80% → 80%");
        await click(page, "Show its 1 species of microbes in the table");
        expect(rows(page, "microbes")[0][1]).toContain("60% → 60%");
    });

    it("finds the species of the taxon that the user zooms in to", async () => {
        const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [1000 + i, Array(6).fill(120 - i)]));
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
        vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
        // The zoom animation reads the transform of the labels, which happy-dom cannot give
        Object.assign(SVGTransformList.prototype, { consolidate: () => null });
        Object.keys(many).forEach((id, i) => TAXA[Number(id)] = [`Species ${id}`, i < 3 ? LACHNO : OSCILLO]);
        const page = await openReport(studyOf(many));
        await chooseRank(page, "Family");

        const cells = card(page, "all-organisms").findAll(".cell");
        await cells.find(cell => cell.attributes("aria-label")!.startsWith("Lachnospiraceae"))!.trigger("click");
        await click(page, "Show its 3 species in the table");
        await vi.waitFor(() => expect(rows(page, "microbes")).toHaveLength(3));
        expect(card(page, "microbes").get("input").element.value).toBe("Lachnospiraceae");
        expect(text(card(page, "microbes").get("thead th"))).toBe("Species");
    });

    it("finds a species by its name or its family, also when it is not one of the largest", async () => {
        const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [1000 + i, Array(6).fill(120 - i)]));
        Object.keys(many).forEach(id => TAXA[Number(id)] = [`Species ${id}`, OSCILLO]);
        const page = await openReport(studyOf(many));

        await type(page, "Find a species", "species 1011");
        expect(rows(page, "microbes")).toHaveLength(1);
        await choose(page, "Heatmap");
        expect(page.get(".sample-heatmap").findAll("tbody tr")).toHaveLength(1);

        await choose(page, "Bars");
        await type(page, "Find a species", "oscillo");
        expect(rows(page, "microbes")).toHaveLength(8);

        await choose(page, "Heatmap");
        await type(page, "Find a species", "nothing");
        expect(page.get(".card-message").text()).toBe("No species matches “nothing”.");
        expect(page.find(".sample-heatmap").exists()).toBe(false);
        // There is no figure to save
        expect(card(page, "microbes").find("button[aria-label='Download the figure']").exists()).toBe(false);
        await choose(page, "Bars");
        expect(card(page, "microbes").find("button[aria-label='Download the figure']").exists()).toBe(true);
    });

    it("shows no organisms when the names could not be looked up, until that works", async () => {
        const lookUp = vi.mocked(useOntologyStore().updateNcbiOntology);
        const working = lookUp.getMockImplementation()!;
        lookUp.mockRejectedValue(new Error("No server"));
        vi.spyOn(console, "warn").mockImplementation(() => undefined);

        const page = await openReport(study);
        expect(page.get(".ui-callout").text()).toContain("The names of the organisms could not be looked up");
        expect(page.find(".report-card").exists()).toBe(false);
        expect(facts(page)).toEqual([]);

        lookUp.mockImplementation(working);
        await click(page, "Try again");
        expect(page.find(".ui-callout").exists()).toBe(false);
        expect(rows(page, "microbes")).toHaveLength(3);
        expect(card(page, "all-organisms")).toBeDefined();
    });

    it("gives no verdict about groups that are too small", async () => {
        const small = await openReport(studyOf({ [HALLII]: [90, 90, 10, 10], [PRAUSNITZII]: [10, 10, 90, 90] }), [2, 2]);
        expect(text(small.get(".study-page__answer"))).toBe(
            "The groups are too small to tell which changes are clear. That needs at least three samples in each group.");
        expect(rows(small, "microbes")[0][1]).toBe("10% → 90%9 times more");
        await toggleDetails(small, "Faecalibacterium prausnitzii");
        expect(text(details(small))).toContain("We cannot tellA test needs at least three samples in each group.");
    });

    it("says so when there is too little of a species to test", async () => {
        const page = await openReport(studyOf({
            [PRAUSNITZII]: [900, 900, 900, 900, 900, 900], [HALLII]: [1, 1, 1, 0, 0, 0]
        }));

        expect(rows(page, "microbes")[1][1]).toBe("0.11% → 0%only in Healthy, too little to test");
        await toggleDetails(page, "Faecalibacterium prausnitzii");
        expect(text(details(page))).toContain("Corrected for 1 species");
        await toggleDetails(page, "Anaerobutyricum hallii");
        expect(text(details(page))).toContain("There is too little to test.");
    });

    it("names the samples without microbes", async () => {
        const page = await openReport(studyOf({
            [PRAUSNITZII]: [100, 0, 100, 100, 100, 100], [HUMAN]: [100, 100, 100, 100, 100, 100]
        }));

        expect(page.get(".ui-callout").text()).toContain("Healthy 2: no peptide comes from a microbe, so nothing is tested.");
        expect(page.find(".study-page__answer:not(:empty)").exists()).toBe(false);
        expect(rows(page, "microbes")[0][1]).toContain("67% → 100%");
    });

    it("has no table of the microbes when nothing comes from a microbe", async () => {
        const page = await openReport(studyOf({ [HUMAN]: [100, 100, 100, 100, 100, 100] }));

        expect(page.get(".ui-callout").text()).toContain("Healthy 1, Healthy 2, Healthy 3, Ill 1, Ill 2, Ill 3:");
        expect(page.findAll(".report-card h2").map(title => title.text())).toEqual(["All organisms", "Known and unknown", "Animals and plants"]);
        expect(card(page, "known").get("[role=img]").attributes("aria-label")).toContain("It is an animal or plant 80%");
        expect(rows(page, "animals-and-plants")[0]).toEqual(["All microbes", ...Array(6).fill("0%")]);
    });

    it("tells about families when no species is known", async () => {
        const known = studyOf({}, { [OSCILLO]: [100, 100, 100, 700, 690, 710], [LACHNO]: [900, 890, 910, 300, 310, 290] });
        const hominidae = new Float64Array([1000, 1000, 1000, 1000, 1000, 1000]);
        const page = await openReport({
            ...known, families: new Map([...known.families, [9604, hominidae]]), totals: addUp([known.microbes, hominidae].map(row => [...row]))
        });

        expect(facts(page)).toEqual([
            "Species: 0", "Families: 2", "Gains most: Oscillospiraceae 10% → 70%", "Loses most: Lachnospiraceae 90% → 30%",
            "Species not known: 100% → 100%"
        ]);
        expect(page.find(".study-facts em").exists()).toBe(false);
        expect(rows(page, "microbes").map(([name]) => name)).toEqual(["Lachnospiraceae", "Oscillospiraceae"]);
        expect(rows(page, "animals-and-plants")[1]).toEqual(["Hominidae", ...Array(6).fill("50%")]);
        expect(card(page, "animals-and-plants").find("em").exists()).toBe(false);

        await chooseIn(page, "Rank", "Species");
        await vi.waitFor(() => expect(text(card(page, "microbes")))
            .toContain("No microbe has enough peptides of its own to tell its species. Choose a higher rank."));
        expect(page.get(".stacked-bars [role=img]").attributes("aria-label")).toBe("Healthy 1: Species unknown 100%");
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
