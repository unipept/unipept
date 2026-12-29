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
import { noOtherChanges, noOtherRanks } from "../../../../../tests/unit/noOtherRanks";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { Contribution, PathwayReason, PathwayReasons } from "@/logic/processors/study/PathwayReasons";
import type { StudyComparison } from "@/logic/processors/study/StudyComparison";
import type { Study } from "@/logic/processors/study/StudyAnalysis";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useOntologyStore from "@/store/OntologyStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import WhyChangedPage from "./WhyChangedPage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const router = createRouter({
    history: createMemoryHistory(),
    routes: [
        { path: "/", component: {} }, { path: "/study", name: "mpaStudy", component: {} },
        { path: "/changed", name: "mpaStudyChanged", component: {} }
    ]
});

const PRAUSNITZII = 853, HALLII = 39488, OSCILLO = 216572, LACHNO = 186803, BACTEROIDACEAE = 815;
const TAXA: Record<NcbiId, string> = {
    [PRAUSNITZII]: "Faecalibacterium prausnitzii", [HALLII]: "Anaerobutyricum hallii",
    [OSCILLO]: "Oscillospiraceae", [LACHNO]: "Lachnospiraceae", [BACTEROIDACEAE]: "Bacteroidaceae"
};

/** A study with the two species, the first one is the largest, and with a family without a known species. */
const study = (microbes = 100): Study => {
    const amounts = (amount: number) => new Float64Array(6).fill(amount);
    return {
        peptides: [{ sequence: "AALTER", species: [], family: 0, annotations: [], isAnimalOrPlant: false, amounts: amounts(100) }],
        nearMisses: new Map(), otherRanks: noOtherRanks(), otherRanksOfAll: noOtherRanks(), ownPeptides: new Map(), animalsAndPlants: new Set(),
        species: new Map([[PRAUSNITZII, amounts(50)], [HALLII, amounts(30)]]),
        families: new Map([[OSCILLO, amounts(50)], [LACHNO, amounts(30)], [BACTEROIDACEAE, amounts(20)]]),
        totals: amounts(100), measured: amounts(100), microbes: amounts(100).with(1, microbes)
    };
};

const part = (species: NcbiId | undefined, family: NcbiId, number: number, making: number): Contribution =>
    ({ species, family, number, making });
/** A pathway that goes from 10% to 20% of all microbes, mostly because the first species makes more of it. */
const pathway = (changes: Partial<PathwayReason> = {}): PathwayReason => ({
    key: "KEGG:map1", share: 0.2, change: 1, pValue: 0.001, correctedPValue: 0.01, isConfirmed: true,
    isClear: true,
    first: [0.1, 0.1, 0.1], second: [0.2, 0.2, 0.2], averages: [0.1, 0.2], samePeptides: [], unknown: 0,
    contributions: [part(PRAUSNITZII, OSCILLO, 0.02, 0.09), part(HALLII, LACHNO, -0.01, 0)],
    reason: "making", reasonPValue: 0.002, correctedReasonPValue: 0.004, ...changes
});

/** The page of a project with two groups of this many samples, after the report is made with these pathways. */
const openReport = async (
    { tested = 40, reasons }: Partial<PathwayReasons> & Pick<PathwayReasons, "reasons">, samples = 3, result = study()
) => {
    const project = useProjectAnalysisStore();
    for (const name of ["Healthy", "Ill"]) {
        const group = project.addGroup(name);
        for (let i = 1; i <= samples; i++) {
            project.addAnalysis(group, `${name} ${i}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    }
    const { page } = await mountComponent(WhyChangedPage, {}, {}, [router]);
    await click(page, "Make the report");
    FakeWorker.started[0].answer(result);
    await flushPromises();
    if (FakeWorker.started.length > 1) {
        await answerComparison({ tested, reasons });
    }
    return page;
};
const answerComparison = async (pathways: PathwayReasons) => {
    const comparison: StudyComparison = {
        species: [], families: [], familiesNextToMiddle: [], familiesLeftOut: [], otherRanks: noOtherChanges(),
        organisms: { species: [], family: [], genus: [], order: [], class: [], phylum: [], domain: [] },
        annotations: { EC: [], GO: [], IPR: [], KEGG: [] },
        proteins: [], pathways, makers: { pathways: [], species: [], families: [] }, enzymes: [], differences: {}
    };
    FakeWorker.started.at(-1)!.answer(comparison);
    await flushPromises();
};
const text = (element: { text: () => string }) => element.text().replace(/[\s\u2009\u00a0]+/g, " ");
const answer = (page: Page) => text(page.get(".study-page__answer"));
const click = async (page: Page, name: string) => {
    await page.findAll("button").find(button => button.text() === name)!.trigger("click");
    await flushPromises();
};
const names = (page: Page) => page.findAll("th .study-table__name").map(text);
const answers = (page: Page) => page.findAll("tr > td:nth-child(4)").map(cell => cell.findAll(":scope > span").map(text));
/** What the details say about the microbes that add most. */
const explained = (page: Page) =>
    page.findAll(".detail-columns h3").find(title => title.text() === "Which reason is larger?")!.element.nextElementSibling!;
const BARS = ["how many there are", "what each makes"];
/** For every pathway what the two bars say. */
const bars = (page: Page) => page.findAll(".reasons-card__table tbody").map(body =>
    body.findAll("[role=img]").map(bar => bar.attributes("aria-label")));
const legend = (page: Page) => page.findAll(".card-legend li").map(text);

describe("WhyChangedPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        resetFakes();
        const ontology = useOntologyStore();
        vi.spyOn(ontology, "updateNcbiOntology").mockImplementation(async ids => ids.forEach(id =>
            ontology.ncbiOntology.set(id, {
                id, name: TAXA[id], rank: "species", lineage: Object.values(NcbiRank).map(() => 0)
            })));
        for (const update of ["updateEcOntology", "updateGoOntology", "updateIprOntology"] as const) {
            vi.spyOn(ontology, update).mockResolvedValue();
        }
    });

    it("answers which reason is the larger one, and shows both for every pathway", async () => {
        const page = await openReport({ reasons: [pathway({ samePeptides: ["KEGG:map8", "KEGG:map99"] })] });

        expect(answer(page)).toContain("or when the same microbes make more of it.");
        expect(facts(page)).toEqual(["Pathways that change: 1", "The same microbes make more or less: 1"]);
        expect(names(page)).toEqual(["Sugar for later"]);
        await toggleDetails(page, "Sugar for later");
        // A pathway without a known name has its code
        expect(page.findAll(".detail-columns li").map(text)).toEqual(["Everything", "map99"]);
        expect(text(page.get("tbody th"))).toContain("and 2 other pathways");
        expect(text(page.get("tbody td"))).toBe("10% → 20%2 times more, clear");
        expect(answers(page)).toEqual([["Each makes more", "mostly F. prausnitzii"]]);
        expect(explained(page).textContent!.trim()).toBe("Most of all: F. prausnitzii makes more of it.");
        expect(explained(page).querySelector("em")!.textContent).toBe("F. prausnitzii");
        expect(bars(page)).toEqual([[
            "how many there are: F. prausnitzii: +2.0 of every 100 proteins, because there are more of them; "
                + "A. hallii: −1.0 of every 100 proteins, because there are fewer of them",
            "what each makes: F. prausnitzii: +9.0 of every 100 proteins, because they make more of it"
        ]]);
        expect(legend(page)).toEqual(["F. prausnitzii", "A. hallii", ...BARS]);
    });

    it.each([
        {
            reason: "number" as const, parts: [part(PRAUSNITZII, OSCILLO, 0.11, 0), part(HALLII, LACHNO, -0.01, 0)],
            texts: ["More microbes", "mostly F. prausnitzii"], more: "Most of all: more F. prausnitzii."
        },
        {
            reason: "both" as const, parts: [part(PRAUSNITZII, OSCILLO, 0.06, 0), part(HALLII, LACHNO, 0, 0.04)],
            texts: ["Both at once"], more: "More F. prausnitzii, and A. hallii makes more of it."
        },
        {
            reason: undefined, parts: [part(undefined, BACTEROIDACEAE, 0.06, 0.04)],
            texts: ["We cannot tell"], more: "More Bacteroidaceae, and each one makes more of it."
        },
        {
            reason: undefined, parts: [part(PRAUSNITZII, OSCILLO, 0.099, 0.001)],
            texts: ["We cannot tell"], more: "More F. prausnitzii."
        },
        {
            reason: undefined, parts: [part(PRAUSNITZII, OSCILLO, 0.001, 0.099)],
            texts: ["We cannot tell"], more: "F. prausnitzii makes more of it."
        },
        {
            // Nobody adds much by its number, and what one makes is not the reason
            reason: "number" as const, parts: [part(PRAUSNITZII, OSCILLO, 0.005, 0.02), part(HALLII, LACHNO, 0.005, 0)],
            texts: ["More microbes"], more: "Many microbes each add a little, or we do not know them."
        },
        {
            reason: undefined, parts: [],
            texts: ["We cannot tell"], more: "Many microbes each add a little, or we do not know them."
        }
    ])("tells the reason in words: $more", async ({ reason, parts, texts, more }) => {
        const page = await openReport({ reasons: [pathway({ reason, contributions: parts })] });

        expect(answers(page)).toEqual([texts]);
        await toggleDetails(page, names(page)[0]);
        expect(explained(page).textContent!.trim()).toBe(more);
    });

    it("explains a difference between the reasons that has no name", async () => {
        const page = await openReport({ reasons: [
            pathway({ reason: undefined, unknown: 0.05 }), pathway({ key: "KEGG:map8", reason: undefined, correctedReasonPValue: 0.2 })
        ] });

        const why = "we do not know enough of the change to name it";
        await toggleDetails(page, names(page)[0]);
        expect(text(page.get(".detail-columns"))).toContain(why);
        await toggleDetails(page, names(page)[1]);
        expect(text(page.get(".detail-columns"))).not.toContain(why);
    });

    it("writes two species in full when their short names are the same", async () => {
        TAXA[HALLII] = "Fictibacterium prausnitzii";
        const page = await openReport({ reasons: [pathway({
            contributions: [part(PRAUSNITZII, OSCILLO, 0.05, 0), part(HALLII, LACHNO, 0.05, 0)]
        })] });
        TAXA[HALLII] = "Anaerobutyricum hallii";

        expect(legend(page)).toEqual(["Faecalibacterium prausnitzii", "Fictibacterium prausnitzii", ...BARS]);
    });

    it("tells it for a pathway that shrinks", async () => {
        const down = { averages: [0.2, 0.1] as [number, number], change: -1 };
        const page = await openReport({ reasons: [
            pathway({ ...down, reason: "making", contributions: [part(PRAUSNITZII, OSCILLO, 0, -0.1)] }),
            pathway({ ...down, key: "KEGG:map9", reason: undefined, contributions: [part(HALLII, LACHNO, -0.05, -0.05)] })
        ] });

        expect(answers(page)).toEqual([
            ["Each makes less", "mostly F. prausnitzii"],
            ["We cannot tell"]
        ]);
        await toggleDetails(page, names(page)[0]);
        expect(explained(page).textContent!.trim()).toBe("Most of all: F. prausnitzii makes less of it.");
        await toggleDetails(page, names(page)[1]);
        expect(explained(page).textContent!.trim()).toBe("Less A. hallii, and each one makes less of it.");
        expect(bars(page)[0][1]).toBe(
            "what each makes: F. prausnitzii: −10 of every 100 proteins, because they make less of it"
        );
    });

    it("shows the bars on one scale, with less on the left and more on the right", async () => {
        const page = await openReport({ reasons: [pathway({ contributions: [
            part(PRAUSNITZII, OSCILLO, 0.05, -0.02), part(HALLII, LACHNO, 0.05, -0.01), part(1, LACHNO, 0, 0.0004)
        ] })] });

        const lanes = page.findAll(".reason-bars__lane").map(lane => [...lane.element.children].map(side =>
            [...side.children].map(bar => Math.round(parseFloat((bar as HTMLElement).style.width)))));
        // The first species is next to the middle on both sides, and the last part is too small to see
        expect(lanes).toEqual([[[], [50, 50]], [[10, 20], []]]);
        expect(legend(page)).toEqual(["F. prausnitzii", "A. hallii", ...BARS]);
    });

    it("puts the species without a colour together, apart from what is unknown", async () => {
        const page = await openReport({ reasons: [pathway({ unknown: 0.02, contributions: [
            part(PRAUSNITZII, OSCILLO, 0.01, 0.01), part(1, LACHNO, 0.01, 0.02), part(2, LACHNO, 0.01, 0.01),
            part(undefined, BACTEROIDACEAE, 0.01, 0)
        ] })] });

        expect(legend(page)).toEqual(["F. prausnitzii", "Other species", "Species unknown or too rare", ...BARS]);
        expect(bars(page)[0][0]).toBe("how many there are: "
            + "F. prausnitzii: +1.0 of every 100 proteins, because there are more of them; "
            + "Other species: +2.0 of every 100 proteins, because there are more of them; "
            + "Species unknown: +1.0 of every 100 proteins, because there are more of them; "
            + "Species unknown or too rare: +2.0 of every 100 proteins");
    });

    it("can show the families", async () => {
        const page = await openReport({ reasons: [pathway({ unknown: 0.01, contributions: [
            part(PRAUSNITZII, OSCILLO, 0.01, 0.03), part(1, OSCILLO, 0.02, 0.01), part(2, 7, 0.01, 0),
            part(undefined, BACTEROIDACEAE, 0.01, 0)
        ] })] });

        await choose(page, "Families");

        expect(legend(page)).toEqual(["Oscillospiraceae", "Bacteroidaceae", "Other families", "Family unknown or too rare", ...BARS]);
        expect(page.find(".card-legend em").exists()).toBe(false);
        expect(bars(page)[0][1]).toBe(
            "what each makes: Oscillospiraceae: +4.0 of every 100 proteins, because they make more of it"
        );
    });

    it("shows only the families when no species is known", async () => {
        const page = await openReport({ reasons: [pathway({ contributions: [part(undefined, BACTEROIDACEAE, 0, 0.1)] })] });

        expect(legend(page)).toEqual(["Bacteroidaceae", ...BARS]);
        expect(page.findAll("button").map(button => button.text())).not.toContain("Families");
    });

    it("shows the details of one pathway at a time, when the user asks for them", async () => {
        const page = await openReport({ reasons: [
            pathway({ key: "KEGG:map8", averages: [0.1, 0.11] }),
            pathway({ reason: "both", unknown: 0.03, contributions: [part(PRAUSNITZII, OSCILLO, 0.03, 0.04)] })
        ] });
        const details = () => page.findAll(".detail-columns").map(text);

        expect(names(page)).toEqual(["Sugar for later", "Everything"]);
        expect(details()).toEqual([]);

        await toggleDetails(page, "Sugar for later");
        expect(details()).toHaveLength(1);
        expect(details()[0]).toContain("Chance alone gives this inabout 1 of 1 000 studiesp-value0.0010");
        expect(details()[0]).toContain("Corrected for 40 pathways0.010");
        expect(details()[0]).toContain("How many there are+3.0What each makes+4.0Unknown or rare microbes+3.0");
        expect(details()[0]).toContain("Equally large reasons give this inabout 1 of 500 studiesp-value0.0020");
        expect(details()[0]).toContain("Corrected for 2 pathways0.0040");
        expect(details()[0]).toContain("so we name both");

        await toggleDetails(page, "Everything");
        expect(openedDetails(page)).toEqual(["Everything"]);
        expect(details()).toHaveLength(1);
        expect(details()[0]).not.toContain("Unknown or rare microbes");
        expect(details()[0]).not.toContain("so we name both");

        await toggleDetails(page, "Everything");
        expect(details()).toEqual([]);
    });

    it("shows the eight largest changes first", async () => {
        const page = await openReport({ reasons: Array.from({ length: 10 }, (_, i) =>
            pathway({ key: `KEGG:map${100 + i}`, averages: [0.1, 0.2 + i / 100] })) });
        expect(names(page)).toEqual([109, 108, 107, 106, 105, 104, 103, 102].map(id => `map${id}`));

        await page.get("[aria-label='Next pathways']").trigger("click");
        expect(names(page)).toEqual(["map101", "map100"]);

        await type(page, "Find a pathway", "map100");
        expect(names(page)).toEqual(["map100"]);
        await type(page, "Find a pathway", "nothing");
        expect(page.get(".reasons-card__none").text()).toBe("No pathway matches “nothing”.");
    });

    it.each([
        { tested: 40, text: "Here, no pathway changes clearly. That does not mean that nothing changes." },
        { tested: 0, text: "Here, there are too few enzymes to tell anything about a pathway." }
    ])("tells why there is nothing to explain with $tested pathways, and leads to all pathways", async ({ tested, text }) => {
        const page = await openReport({ tested, reasons: [] });

        expect(answer(page)).toContain(text);
        expect(page.findAll("a").find(link => link.text() === "All functions")!.attributes("href")).toBe("/changed#functions");
        expect(page.find(".report-card").exists()).toBe(false);
    });

    it("names the sample without microbes, which is why nothing is compared", async () => {
        const page = await openReport({ tested: 0, reasons: [] }, 3, study(0));

        expect(answer(page)).toContain("Here, nothing is compared, because no peptide of Healthy 2 comes from a microbe.");
        expect(answer(page)).not.toContain("too few enzymes");
    });

    it("tells that the pathways cannot be loaded, and can try again", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        pathwayPilot.failing = true;
        const page = await openReport({ tested: 0, reasons: [] });
        expect(answer(page)).toMatch(/the same microbes make more of it\.$/);
        expect(page.get(".ui-callout").text()).toContain("The pathways could not be loaded");
        expect(page.text()).not.toContain("All functions");
        warn.mockRestore();

        pathwayPilot.failing = false;
        await click(page, "Try again");
        await answerComparison({ tested: 40, reasons: [pathway()] });

        expect(page.find(".ui-callout").exists()).toBe(false);
        expect(names(page)).toEqual(["Sugar for later"]);
    });

    it("gives no answer about groups that are too small", async () => {
        const page = await openReport({ reasons: [] }, 2);

        expect(answer(page)).toBe("The groups are too small to tell which changes are clear. "
            + "That needs at least three samples in each group.");
        expect(page.find(".report-card").exists()).toBe(false);
    });
});
