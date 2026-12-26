// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import fakeFullscreen from "../../../../../tests/unit/fakeFullscreen";
import mountComponent, { choose, chooseIn, names, rowNames, segments, type } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { annotationOf, ontologyWith, resets } from "../../../../../tests/unit/reportFakes";
import { EcNamespace } from "@/logic/communicators/unipept/functional/EcResponse";
import SinglePeptideEcCard from "./SinglePeptideEcCard.vue";

const { download, downloadSvg } = vi.hoisted(() => ({ download: vi.fn(), downloadSvg: vi.fn() }));

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/composables/useCsvDownload", async original => ({ ...await original<object>(), default: () => ({ download }) }));
vi.mock("@/composables/useSvgDownload", () => ({ default: () => ({ downloadSvg }) }));
vi.mock("@/components/results/taxonomic/Treeview.vue", async () => ({ default: (await import("../../../../../tests/unit/reportFakes")).chartStub("tree") }));

const functions = [
    { code: "EC:1.1.1.1", name: "alcohol dehydrogenase", namespace: EcNamespace.Oxidoreductases },
    { code: "EC:2.7.7.6", name: "DNA-directed RNA polymerase", namespace: EcNamespace.Transferases }
];

const mountCard = (annotations: Record<string, number> = { "EC:1.1.1.1": 3, "EC:2.7.7.6": 9 }, annotated = 10) => {
    const pinia = ontologyWith({ functions });
    const assay = fakePeptideAssay({
        proteins: Array.from({ length: 12 }, (_, i) => fakeProtein(`P${i}`, 2)),
        data: { proteinCounts: { all: annotated, EC: annotated, GO: 0, IPR: 0 }, annotations }
    });
    return mountComponent(SinglePeptideEcCard, { annotation: annotationOf(assay, "ec-numbers"), assay }, {}, [pinia]);
};

describe("SinglePeptideEcCard", () => {
    let removeFullscreen: () => void;

    beforeEach(() => {
        removeFullscreen = fakeFullscreen();
        download.mockReset().mockResolvedValue(true);
        downloadSvg.mockReset().mockResolvedValue(true);
        resets.length = 0;
    });
    afterEach(() => removeFullscreen());

    it("starts on the table, most proteins first, with a filter and the table download", async () => {
        const { page } = await mountCard();

        expect(page.get("h3#ec-numbers").text()).toBe("EC numbers");
        expect(page.get(".report-card__result").text()).toBe("10 proteins · 2 numbers");
        expect(segments(page)).toEqual([["Table", true], ["Tree", false]]);
        expect(rowNames(page)).toEqual(["DNA-directed RNA polymerase", "alcohol dehydrogenase"]);
        expect(page.find('[aria-label="Download as image"]').exists()).toBe(false);
        expect(page.find(".report-card__footer").exists()).toBe(false);
    });

    it("filters the table on a code or a name, and downloads the rows that it shows", async () => {
        const { page } = await mountCard();

        await type(page, "Filter the EC numbers", "2.7.7");
        expect(rowNames(page)).toEqual(["DNA-directed RNA polymerase"]);

        await type(page, "Filter the EC numbers", "Alcohol");
        expect(rowNames(page)).toEqual(["alcohol dehydrogenase"]);
        await chooseIn(page, "Download the table", "Comma");
        expect(download.mock.calls).toEqual([[[["proteins", "ec number", "name"], ["3", "EC:1.1.1.1", "alcohol dehydrogenase"]], "unipept_MDGTEYIIVK_ec_table.csv", ","]]);

        await type(page, "Filter the EC numbers", "kinase");
        expect(page.get(".spa-report__empty").text()).toBe('No EC number in this list matches "kinase"');
    });

    it("shows the numbers as a tree that counts proteins, with its own controls and hint", async () => {
        const { page, wrapper } = await mountCard();

        await choose(page, "Tree");

        const tree = wrapper.getComponent({ name: "tree" });
        expect(tree.props("unit")).toEqual(["annotation", "annotations"]);
        const classes = tree.props("ncbiRoot").children.map((child: { name: string, count: number }) => [child.name.slice(0, 4), child.count]);
        expect(classes.sort()).toEqual([["EC:1", 3], ["EC:2", 9]]);
        expect(page.find('input[aria-label="Filter the EC numbers"]').exists()).toBe(false);
        expect(names(page, ".control-icon-button[aria-label], button.control-icon-button")).toContain("Reset the view");
        expect(page.get(".report-card__footer").text()).toMatch(/^Scroll to zoom and drag to move the tree\./);

        await page.get('[aria-label="Reset the view"]').trigger("click");
        expect(resets).toEqual(["tree"]);
    });

    it("saves the image of the tree under the name of the peptide", async () => {
        const { page } = await mountCard();
        await choose(page, "Tree");

        await chooseIn(page, "Download as image", "SVG");

        expect(downloadSvg.mock.calls.map(([image, name]) => [image.id, name])).toEqual([["tree", "unipept_MDGTEYIIVK_ec_tree.svg"]]);
    });

    it("fills the screen with the tree, which can be reset and saved there", async () => {
        const { page } = await mountCard();
        await choose(page, "Tree");

        await page.get('[aria-label="Fullscreen"]').trigger("click");
        await flushPromises();
        const screen = page.get(".fullscreen-box");
        expect(document.fullscreenElement!.contains(screen.get(".chart").element)).toBe(true);
        await screen.get('[aria-label="Reset the view"]').trigger("click");
        expect(resets).toEqual(["tree"]);

        await screen.get('[aria-label="Download as image"]').trigger("click");
        await flushPromises();
        expect(document.fullscreenElement!.contains(page.get("[role=menu]").element)).toBe(true);
        await page.get("[role=menuitem]").trigger("click");
        expect(downloadSvg).toHaveBeenCalledOnce();
    });

    it("keeps the filter of the table while the tree is shown", async () => {
        const { page } = await mountCard();
        await type(page, "Filter the EC numbers", "alcohol");

        await choose(page, "Tree");
        await choose(page, "Table");

        expect(rowNames(page)).toEqual(["alcohol dehydrogenase"]);
    });

    it("shows only the line without controls when no matched protein has an EC number", async () => {
        const { page } = await mountCard({}, 0);

        expect(page.get(".spa-report__empty").text()).toBe("No matched protein has an EC number.");
        expect(page.find("button").exists()).toBe(false);
    });
});
