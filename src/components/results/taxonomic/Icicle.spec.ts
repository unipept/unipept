// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { Icicle as UnipeptIcicle, type IcicleSettings } from "unipept-visualizations";
import mountComponent from "../../../../tests/unit/mountComponent";
import NcbiTreeNode from "@/logic/ontology/taxonomic/NcbiTreeNode";
import Icicle from "./Icicle.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const node = (id: number, name: string, rank: string, count: number, children: NcbiTreeNode[] = []) => {
    const result = new NcbiTreeNode(id, name, rank);
    result.count = count;
    children.forEach(child => result.addChild(child));
    return result;
};

/** A tree with a group without a main rank between the domain and the phyla. */
const tree = () => node(1, "Organism", "no rank", 1201, [
    node(2, "Bacteria", "domain", 1200, [node(1783272, "Terrabacteria group", "clade", 1200, [
        node(1239, "Bacillota", "phylum", 1000), node(201174, "Actinomycetota", "phylum", 200)
    ])]),
    node(2759, "Eukaryota", "domain", 1)
]);

describe("Icicle", () => {
    const size = { width: 1000, height: 500 };

    beforeEach(() => {
        // The size of the box, which happy-dom does not have
        size.width = 1000;
        vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => size.width);
        vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(() => size.height);
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    const mountIcicle = async (ncbiRoot = tree()) => {
        const mounted = await mountComponent(Icicle, { ncbiRoot });
        await flushPromises();
        return {
            ...mounted,
            ranks: () => mounted.wrapper.findAll(".header").map(header => header.text()),
            cells: () => mounted.wrapper.findAll(".cell").map(cell => cell.attributes("aria-label")!.replace(/\s/g, " "))
        };
    };

    it("has a column per rank, with a cell and its number of proteins for each taxon of that rank", async () => {
        const { ranks, cells } = await mountIcicle();

        expect(ranks()).toEqual(["DOMAIN", "PHYLUM"]);
        expect(cells()).toEqual(["Bacteria, 1 200 proteins", "Bacillota, 1 000 proteins", "Actinomycetota, 200 proteins", "Eukaryota, 1 protein"]);
    });

    it("puts small taxa in one cell, which says how many it holds when it is opened", async () => {
        const small = Array.from({ length: 9 }, (_, i) => node(20 + i, `Small ${i}`, "phylum", i + 1));
        const { wrapper, cells } = await mountIcicle(node(1, "Organism", "no rank", 1045, [
            node(2, "Bacteria", "domain", 1045, [node(1239, "Bacillota", "phylum", 1000), ...small])
        ]));
        expect(cells()).toEqual(["Bacteria, 1 045 proteins", "Bacillota, 1 000 proteins", "other, 45 proteins"]);

        // The zoom animation reads the transform of the labels, which happy-dom cannot give
        Object.assign(SVGTransformList.prototype, { consolidate: () => null });
        await wrapper.get(".cell.other").trigger("click");

        expect(cells()[0]).toBe("Bacteria, 45 of 1 045 proteins, other: 9 taxa");
    });

    it("tells where the user zooms to, and stays there when the settings change", async () => {
        const { wrapper, props, cells } = await mountIcicle();
        Object.assign(SVGTransformList.prototype, { consolidate: () => null });
        await wrapper.findAll(".cell")[1].trigger("click");
        expect(wrapper.emitted("zoom")!.at(-1)).toEqual([1239]);

        props.configure = (settings: IcicleSettings) => settings.getSecondaryLabel = ({ count }) => `${count} peptides`;
        await flushPromises();
        expect(cells()).toEqual(["Bacillota, 1000 peptides"]);

        (wrapper.vm as unknown as { reset: () => void }).reset();
        expect(wrapper.emitted("zoom")!.at(-1)).toEqual([1]);
        expect(cells()).toHaveLength(4);
    });

    it("shows the ranks that have room, and says that there are more", async () => {
        size.width = 250;
        const { ranks, cells } = await mountIcicle(node(1, "Organism", "no rank", 4, [
            node(2, "Bacteria", "domain", 4, [node(1239, "Bacillota", "phylum", 4, [node(186801, "Clostridia", "class", 4)])])
        ]));

        expect(ranks()).toEqual(["DOMAIN", "PHYLUM"]);
        expect(cells()[1]).toBe("Bacillota, 4 proteins, more ranks below");
    });

    it("draws another tree in place of the first one, gives its image, and stops with the page", async () => {
        const destroy = vi.spyOn(UnipeptIcicle.prototype, "destroy");
        const { wrapper, props, cells, unmount } = await mountIcicle();

        props.ncbiRoot = node(1, "Organism", "no rank", 3, [node(10239, "Viruses", "domain", 3)]);
        await flushPromises();

        expect(destroy).toHaveBeenCalledOnce();
        expect(cells()).toEqual(["Viruses, 3 proteins"]);
        expect((wrapper.vm as unknown as { image: Element }).image).toBe(wrapper.get("svg").element);

        unmount();
        expect(destroy).toHaveBeenCalledTimes(2);
    });
});
