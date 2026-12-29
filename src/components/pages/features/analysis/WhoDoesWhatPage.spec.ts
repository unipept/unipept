// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import FakeWorker from "../../../../../tests/unit/FakeWorker";
import { resetFakes } from "../../../../../tests/unit/analysisFakes";
import { noOtherRanks } from "../../../../../tests/unit/noOtherRanks";
import { pathwayPilot } from "../../../../../tests/unit/fakePathwayPilot";
import { chooseIn, facts, openedDetails, type Page, toggleDetails } from "../../../../../tests/unit/mountComponent";
import {
    BACTEROIDACEAE, click, EUBACTERIALES, fakeNames, HALLII, LACHNO, openReport, peptides, PRAUSNITZII, shareRows, studyOf, text
} from "../../../../../tests/unit/studyReport";
import useOntologyStore from "@/store/OntologyStore";
import WhoDoesWhatPage from "./WhoDoesWhatPage.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../../../../tests/unit/FakeWorker"));

const EQUAL = [100, 101, 99, 100, 99, 101];
const SUGARS = ["EC:9.9.9.1", "EC:9.9.9.2", "EC:9.9.9.3"], ENERGY = ["EC:8.8.8.1", "EC:8.8.8.2", "EC:8.8.8.3"];
/** The first species makes much more of the sugar enzymes, and the second one makes less of the energy enzymes. */
const study = () => studyOf(
    peptides(50, PRAUSNITZII, EQUAL), peptides(40, HALLII, EQUAL),
    ...SUGARS.map(enzyme => peptides(5, PRAUSNITZII, [20, 21, 19, 200, 210, 190], enzyme)),
    ...SUGARS.map(enzyme => peptides(1, HALLII, [10, 11, 9, 10, 9, 11], enzyme)),
    ...ENERGY.map(enzyme => peptides(5, HALLII, [300, 310, 290, 60, 61, 59], enzyme)),
    peptides(20, LACHNO, EQUAL)
);

const answer = (page: Page) => text(page.get(".study-page__answer"));
const rows = (page: Page) => page.findAll(".study-table tbody tr").filter(row => row.find("th").exists()).map(row => [
    text(row.get("th")),
    ...row.findAll("td:not(.details-row__toggle)").map(cell => cell.find("svg.maker-discs").exists()
        ? cell.get("svg").attributes("aria-label")
        : text(cell))
]);
const columns = (page: Page) => page.findAll(".study-table thead th").map(text);
const details = (page: Page) => page.get(".detail-columns");
const listed = (page: Page) => shareRows(details(page));

describe("WhoDoesWhatPage", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
        resetFakes();
        fakeNames();
    });

    it("tells who is behind most of the changes, and how much each species makes", async () => {
        const page = await openReport(WhoDoesWhatPage, study());

        expect(facts(page)).toEqual([
            "Largest part of what was added: F. prausnitzii 100% of it", "Largest part of what was lost: A. hallii 100% of it"
        ]);
        expect(page.findAll(".study-facts em")).toHaveLength(2);
        expect(columns(page))
            .toEqual(["Pathway", "F. prausnitzii33% → 54%", "A. hallii54% → 33%", "All microbes together"]);
        expect(rows(page)).toEqual([
            ["Energy from food", "–", "28% → 6.0%, clear", "28% → 6.0%4.7 times less, clear"],
            ["Sugar for later", "1.9% → 20%, clear", "0.19% → 0.20%, not clear", "2.1% → 20%9.7 times more, clear"]
        ]);
        expect(text(page.get(".study-page__sure"))).toContain("We tested every species with every pathway: 3 pairs, "
            + "of which 2 change clearly.");
    });

    it("gives the largest circle of a row the same size, and a colour to clear changes only", async () => {
        const page = await openReport(WhoDoesWhatPage, study());

        const row = page.findAll(".study-table tbody tr").at(-1)!;
        const [grown, small] = row.findAll("svg.maker-discs");
        expect(grown.classes()).toContain("maker-discs--more");
        expect(small.classes()).toEqual(["maker-discs"]);
        const radii = (svg: typeof grown) => svg.findAll("circle").map(circle => Number(circle.attributes("r")));
        const [second, before] = radii(grown);
        expect(second).toBe(17);
        // The area is the share
        expect((before / second) ** 2).toBeCloseTo(0.0189 / 0.2009, 2);
        expect(radii(small)[1]).toBeGreaterThan(1.3);
    });

    it("shows the largest pathways, and the families", async () => {
        const page = await openReport(WhoDoesWhatPage, study());

        await click(page, "All pathways");
        await chooseIn(page, "Rank", "Family");
        await vi.waitFor(() => expect(columns(page)[1]).toBe("Lachnospiraceae67% → 46%"));
        expect(columns(page)[2]).toBe("Oscillospiraceae33% → 54%");
        expect(rows(page)).toEqual([
            ["Energy from food", "28% → 6.0%, clear", "–", "28% → 6.0%4.7 times less, clear"],
            ["Sugar for later", "0.19% → 0.20%, not clear", "1.9% → 20%, clear", "2.1% → 20%9.7 times more, clear"]
        ]);
    });

    it("shows the other ranks, with what no single family has", async () => {
        const higherTaxa = { genus: 0, order: EUBACTERIALES, class: 0, phylum: 0, domain: 0 };
        const own = study();
        const shared = peptides(5, LACHNO, [20, 21, 19, 200, 210, 190], SUGARS[0]).map(peptide => ({ ...peptide, family: 0 }));
        const result = studyOf(own.peptides, shared);
        const page = await openReport(WhoDoesWhatPage, {
            ...result,
            higherTaxa: new Map([PRAUSNITZII, HALLII].map(id => [id, higherTaxa])),
            peptides: result.peptides.map(peptide => peptide.species.length > 0 ? peptide : { ...peptide, higherTaxa }),
            otherRanks: { ...noOtherRanks(), order: new Map([[EUBACTERIALES, result.microbes]]) }
        });

        await chooseIn(page, "Rank", "Order");
        await vi.waitFor(() => expect(columns(page)).toEqual(["Pathway", "Eubacteriales100% → 100%", "All microbes together"]));
        // The order makes all of it, so nothing is left
        const [, pathway] = rows(page);
        expect(pathway[2]).toContain(pathway[1]!.replace(", clear", ""));
        expect(text(page.get(".study-page__sure"))).toContain("We tested every order with every pathway: 2 pairs, of which 2");
        await toggleDetails(page, "Eubacteriales");
        expect(text(details(page))).toContain("Which families are in it?");
        expect(text(details(page))).toContain("Corrected for 1 order");
    });

    it("waits for the names of a rank, and can search when one rank has many microbes", async () => {
        const own = study();
        const genera = new Map([1, 2, 3, 4, 5, 6, 7].map(id => [id, own.microbes]));
        const page = await openReport(WhoDoesWhatPage, { ...own, otherRanks: { ...noOtherRanks(), genus: genera } });
        expect(page.find("[aria-label='Find a pathway or species']").exists()).toBe(true);
        let answer = () => {};
        vi.mocked(useOntologyStore().updateNcbiOntology).mockReturnValueOnce(new Promise(resolve => answer = resolve));

        await chooseIn(page, "Rank", "Genus");
        await vi.waitFor(() => expect(page.find("[aria-label='Looking up the names']").exists()).toBe(true));
        expect(page.find("table").exists()).toBe(false);
        answer();
        await vi.waitFor(() => expect(page.find("table").exists()).toBe(true));
        expect(page.find("[aria-label='Looking up the names']").exists()).toBe(false);
    });

    it("tells more about the pathway or the microbe that the user chooses", async () => {
        const page = await openReport(WhoDoesWhatPage, study());

        await toggleDetails(page, "Sugar for later");
        expect(openedDetails(page)).toEqual(["Sugar for later"]);
        expect(listed(page)).toEqual(["F. prausnitzii 1.9% → 20%", "A. hallii 0.19% → 0.20%"]);

        await toggleDetails(page, "Energy from food");
        expect(openedDetails(page)).toEqual(["Energy from food"]);
        expect(text(details(page))).toContain("Corrected for 2 pathways");
        expect(listed(page)).toEqual(["A. hallii 28% → 6.0%"]);
        // The details are below the row of the pathway itself
        expect(page.get(".study-table__open .study-table__name").text()).toBe("Energy from food");

        await toggleDetails(page, "Anaerobutyricum hallii");
        expect(openedDetails(page)).toEqual(["Anaerobutyricum hallii"]);
        expect(text(details(page))).toContain("Corrected for 2 species");
        expect(listed(page)).toEqual(["Energy from food 28% → 6.0%", "Sugar for later 0.19% → 0.20%"]);
        // The details are below the name in the head of the table
        expect(page.findAll(".study-table tbody tr")[0].find(".detail-columns").exists()).toBe(true);
        await toggleDetails(page, "Anaerobutyricum hallii");
        expect(page.find(".detail-columns").exists()).toBe(false);

        await chooseIn(page, "Rank", "Family");
        await vi.waitFor(() => expect(columns(page)[1]).toContain("ceae"));
        await toggleDetails(page, "Lachnospiraceae");
        expect(text(details(page))).toContain("Corrected for 2 families");
        expect(listed(page))
            .toEqual(["A. hallii 54% → 33%", "Energy from food 28% → 6.0%", "Sugar for later 0.19% → 0.20%"]);
        await toggleDetails(page, "Energy from food");
        expect(listed(page)).toEqual(["Lachnospiraceae 28% → 6.0%"]);
    });

    it("starts with the largest changes, and names the pathways of the same proteins", async () => {
        const vitamins = ["EC:7.7.7.1", "EC:7.7.7.2", "EC:7.7.7.3"];
        const page = await openReport(WhoDoesWhatPage, studyOf(
            peptides(50, PRAUSNITZII, EQUAL),
            ...vitamins.map(enzyme => peptides(5, PRAUSNITZII, [50, 51, 49, 150, 151, 149], enzyme)),
            ...SUGARS.map(enzyme => peptides(5, PRAUSNITZII, [20, 21, 19, 200, 210, 190], enzyme)),
            ...SUGARS.map(enzyme => peptides(1, HALLII, [10, 11, 9, 10, 9, 11], enzyme)),
            ...ENERGY.map(enzyme => peptides(5, PRAUSNITZII, [600, 601, 599, 880, 881, 879], enzyme))
        ));

        expect(rows(page).map(([pathway]) => pathway))
            .toEqual(["Sugar for later", "Vitaminsand 1 other pathway"]);
        await toggleDetails(page, "Sugar for later");
        expect(details(page).text()).not.toContain("Pathways with the same proteins");
        await toggleDetails(page, "Vitamins");
        expect(text(details(page))).toContain("Pathways with the same proteinsMore vitamins");
        await toggleDetails(page, "Faecalibacterium prausnitzii");
        expect(listed(page).map(row => row.replace(/ [\d.]+%.*/, "")))
            .toEqual(["Sugar for later", "Vitamins", "More vitamins", "Energy from food"]);

        // The largest pathway does not change clearly
        await toggleDetails(page, "Faecalibacterium prausnitzii");
        await click(page, "All pathways");
        await vi.waitFor(() => expect(rows(page).map(([pathway]) => pathway))
            .toEqual(["Sugar for later", "Vitamins", "More vitamins", "Energy from food"]));
    });

    it("shows the largest pathways when none of them changes clearly", async () => {
        const page = await openReport(WhoDoesWhatPage, studyOf(
            peptides(60, HALLII, EQUAL), ...ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme))
        ));

        expect(answer(page)).toBe("No pathway changes clearly. These are the largest ones.");
        expect(page.findAll("button").map(button => button.text())).not.toContain("Clear changes");
        expect(rows(page)).toHaveLength(1);
        expect(text(page.get(".study-page__sure"))).toContain("1 pair, of which 0 change clearly.");
    });

    it("tells about families when no species is known", async () => {
        const page = await openReport(WhoDoesWhatPage, studyOf(
            peptides(60, BACTEROIDACEAE, EQUAL), peptides(50, LACHNO, EQUAL),
            ...SUGARS.map(enzyme => peptides(5, BACTEROIDACEAE, [20, 21, 19, 200, 210, 190], enzyme))
        ));

        expect(facts(page)).toEqual(["Largest part of what was added: Bacteroidaceae 100% of it"]);
        expect(page.find(".study-facts em").exists()).toBe(false);
        expect(columns(page)[1]).toContain("Bacteroidaceae");

        await chooseIn(page, "Rank", "Species");
        expect(page.find("table").exists()).toBe(false);
        expect(text(page.get(".makers-card__none"))).toContain("Choose a higher rank.");
    });

    it("also names a family of which the species are not known", async () => {
        const page = await openReport(WhoDoesWhatPage, studyOf(
            peptides(60, BACTEROIDACEAE, EQUAL), peptides(60, HALLII, EQUAL),
            ...SUGARS.map(enzyme => peptides(5, BACTEROIDACEAE, [20, 21, 19, 200, 210, 190], enzyme)),
            ...ENERGY.map(enzyme => peptides(5, HALLII, EQUAL, enzyme))
        ));

        expect(facts(page)).toEqual(["Largest part of what was added: Unknown species of Bacteroidaceae 100% of it"]);
        expect(page.find(".study-facts em").exists()).toBe(false);
        expect(rows(page)).toEqual([["Sugar for later", "–", "2.2% → 18%", "2.2% → 18%8.4 times more, clear"]]);
        expect(text(page.get(".study-page__sure"))).toContain("We tested every species with every pathway: 1 pair, of which 0");

        await toggleDetails(page, "Sugar for later");
        expect(listed(page)).toEqual(["Unknown species 2.2% → 18%"]);
    });

    it("still calls the species of a family unknown when the pathways have no species at all", async () => {
        const page = await openReport(WhoDoesWhatPage, studyOf(
            peptides(60, BACTEROIDACEAE, EQUAL), peptides(60, HALLII, EQUAL),
            ...SUGARS.map(enzyme => peptides(5, BACTEROIDACEAE, [20, 21, 19, 200, 210, 190], enzyme))
        ));

        expect(facts(page)).toEqual(["Largest part of what was added: Unknown species of Bacteroidaceae 100% of it"]);
    });

    it("shows the largest pathways without a verdict when the groups are too small", async () => {
        const page = await openReport(WhoDoesWhatPage, study(), 2);

        expect(answer(page)).toContain("The groups are too small to tell which changes are clear.");
        expect(rows(page)).toEqual([
            ["Energy from food", "29% → 17%", "–", "29% → 17%1.7 times less"],
            ["Sugar for later", "0.20% → 0.19%", "1.9% → 11%", "2.1% → 11%5.3 times more"]
        ]);
        await toggleDetails(page, "Energy from food");
        expect(text(details(page))).toContain("A test needs at least three samples in each group.");
        expect(page.find(".study-page__sure").exists()).toBe(false);
    });

    it("has no table without pathways", async () => {
        const none = await openReport(WhoDoesWhatPage, studyOf(peptides(60, HALLII, EQUAL)));

        expect(answer(none)).toBe("There are too few enzymes to tell anything about a pathway.");
        expect(none.find("table").exists()).toBe(false);
        expect(none.find(".detail-columns").exists()).toBe(false);
    });

    it("says so when the pathways cannot be loaded", async () => {
        vi.spyOn(console, "warn").mockImplementationOnce(() => undefined);
        pathwayPilot.failing = true;
        const page = await openReport(WhoDoesWhatPage, study());

        expect(answer(page)).toBe("");
        expect(page.get(".ui-callout").text()).toContain("The pathways could not be loaded");
    });
});
