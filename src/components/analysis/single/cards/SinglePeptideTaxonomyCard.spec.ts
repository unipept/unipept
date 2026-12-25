// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { choose, chooseIn, names, segments } from "../../../../../tests/unit/mountComponent";
import fakeFullscreen from "../../../../../tests/unit/fakeFullscreen";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { ontologyWith, resets } from "../../../../../tests/unit/reportFakes";
import { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import ReportCard from "@/components/shared/ReportCard.vue";
import SinglePeptideTaxonomyCard from "./SinglePeptideTaxonomyCard.vue";

const { download, downloadSvg, downloadPng } = vi.hoisted(() => ({ download: vi.fn(), downloadSvg: vi.fn(), downloadPng: vi.fn() }));

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/composables/useCsvDownload", async original => ({ ...await original<object>(), default: () => ({ download }) }));
vi.mock("@/composables/useSvgDownload", () => ({ default: () => ({ downloadSvg }) }));
vi.mock("@/composables/usePngDownload", () => ({ default: () => ({ downloadPng }) }));
vi.mock("@/components/results/taxonomic/Icicle.vue", async () => ({ default: (await import("../../../../../tests/unit/reportFakes")).chartStub("icicle") }));
vi.mock("@/components/results/taxonomic/Treeview.vue", async () => ({ default: (await import("../../../../../tests/unit/reportFakes")).chartStub("tree") }));

const taxa = [
    new NcbiTaxon(1, "root", "no rank", []),
    new NcbiTaxon(572511, "Blautia", "genus", []),
    new NcbiTaxon(89014, "Blautia difficilis", "species", [])
];
const proteins = [fakeProtein("P1", 89014), fakeProtein("P2", 89014), fakeProtein("P3", 1121115), fakeProtein("P4", 1550024)];

const mountCard = (data: NonNullable<Parameters<typeof fakePeptideAssay>[0]>["data"] = {}) =>
    mountComponent(SinglePeptideTaxonomyCard, { assay: fakePeptideAssay({ proteins, data }) }, {}, [ontologyWith({ taxa })]);

const ICICLE_HINT = "Click a cell to zoom in. Click the first column or right-click to zoom out.";

describe("SinglePeptideTaxonomyCard", () => {
    let removeFullscreen: () => void;

    beforeEach(() => {
        removeFullscreen = fakeFullscreen();
        resets.length = 0;
        [download, downloadSvg, downloadPng].forEach(save => save.mockReset().mockResolvedValue(true));
    });
    afterEach(() => removeFullscreen());

    it.each([
        ["the lowest common ancestor", { lca: 572511 }, "4 proteins in 3 organisms, all in the genus Blautia"],
        ["no ancestor for the root, which has no rank", {}, "4 proteins in 3 organisms"],
        ["more proteins than the API returned", { cutoffUsed: true }, "More than 4 proteins in 3 organisms"]
    ])("names %s", async (_, data, line) => {
        const { page } = await mountCard(data);

        expect(page.get("h2#taxonomy").text()).toBe("Taxonomy");
        expect(page.get(".report-card__result").text()).toBe(line);
    });

    it("starts on the icicle, with its instructions and the downloads of the lineage table and the image", async () => {
        const { page } = await mountCard();

        expect(segments(page)).toEqual([["Icicle", true], ["Tree", false]]);
        expect(names(page, "button.control-icon-button")).toEqual(["Download the lineage table", "Download as image", "Reset the view", "Fullscreen"]);
        expect(page.get(".chart").text()).toBe("icicle");
        expect(page.get(".report-card__footer").text()).toBe(ICICLE_HINT);
    });

    it("shows the tree on request, with its own instructions and without the lineage table", async () => {
        const { page, wrapper } = await mountCard();
        expect(wrapper.getComponent({ name: "icicle" }).props("ncbiRoot")).toMatchObject({ id: 1 });

        await choose(page, "Tree");

        expect(page.get(".chart").text()).toBe("tree");
        const tree = wrapper.getComponent({ name: "tree" });
        expect(tree.props()).toMatchObject({ ncbiRoot: { id: 1 }, unit: ["protein", "proteins"] });
        expect(tree.props("branchColors")).not.toHaveLength(0);
        expect(page.get(".report-card__footer").text()).toMatch(/^Scroll to zoom and drag to move the tree\./);
        expect(names(page, "button.control-icon-button")).toEqual(["Download as image", "Reset the view", "Fullscreen"]);
    });

    it("resets and saves the chart that is shown", async () => {
        const { page } = await mountCard();

        await page.get('[aria-label="Reset the view"]').trigger("click");
        await chooseIn(page, "Download as image", "SVG");
        await choose(page, "Tree");
        await page.get('[aria-label="Reset the view"]').trigger("click");
        await chooseIn(page, "Download as image", "PNG, high resolution");

        expect(resets).toEqual(["icicle", "tree"]);
        expect(downloadSvg.mock.calls.map(([image, name]) => [image.id, name])).toEqual([["icicle", "unipept_MDGTEYIIVK_taxonomy_icicle.svg"]]);
        expect(downloadPng.mock.calls.map(([image, name, scale]) => [image.id, name, scale])).toEqual([["tree", "unipept_MDGTEYIIVK_taxonomy_tree.png", 4]]);
    });

    it("saves a lineage table with a row per organism, most proteins first", async () => {
        const { page } = await mountCard();

        await chooseIn(page, "Download the lineage table", "Semicolon");

        const [[header, ...rows], name, separator] = download.mock.calls[0];
        expect(name).toBe("unipept_MDGTEYIIVK_lineage_table.csv");
        expect(separator).toBe(";");
        expect(header).toEqual(expect.arrayContaining(["domain", "species"]));
        expect(rows).toHaveLength(3);
        expect(rows[0]).toContain("Blautia difficilis");
    });

    it("keeps the element that fills the screen when the view changes there, and shows that view after it", async () => {
        const { page, wrapper } = await mountCard();
        const cardView = () => wrapper.getComponent(ReportCard).props("view");

        await page.get('[aria-label="Fullscreen"]').trigger("click");
        await flushPromises();
        const screen = document.fullscreenElement!;
        expect(page.get(".fullscreen-box__hint").text()).toBe(ICICLE_HINT);

        await page.findAll(".fullscreen-box__bar button[aria-pressed]")[1].trigger("click");
        await flushPromises();
        expect(document.fullscreenElement).toBe(screen);
        expect(screen.isConnected).toBe(true);
        expect(screen.querySelector(".chart")!.textContent).toBe("tree");
        expect(cardView()).toBe("icicle");

        await page.get('[aria-label="Exit fullscreen"]').trigger("click");
        await flushPromises();
        expect(document.fullscreenElement).toBeNull();
        expect(cardView()).toBe("tree");
        expect(page.get(".chart").text()).toBe("tree");
        expect(page.find(".fullscreen-box__bar").exists()).toBe(false);
    });

    it("resets the chart and saves the lineage table in fullscreen, where the menu opens inside the screen", async () => {
        const { page } = await mountCard();
        await page.get('[aria-label="Fullscreen"]').trigger("click");
        await flushPromises();
        const screen = page.get(".fullscreen-box");

        await screen.get('[aria-label="Reset the view"]').trigger("click");
        expect(resets).toEqual(["icicle"]);

        await screen.get('[aria-label="Download the lineage table"]').trigger("click");
        await flushPromises();
        expect(document.fullscreenElement!.contains(page.get("[role=menu]").element)).toBe(true);
        await page.findAll("[role=menuitem]")[0].trigger("click");
        await flushPromises();
        expect(download.mock.calls.map(([, name]) => name)).toEqual(["unipept_MDGTEYIIVK_lineage_table.csv"]);
    });

    it("has no Fullscreen button in a browser that cannot fill the screen", async () => {
        removeFullscreen();

        const { page } = await mountCard();

        expect(page.find('[aria-label="Fullscreen"]').exists()).toBe(false);
    });
});
