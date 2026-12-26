// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import type { TreeviewSettings } from "unipept-visualizations";
import mountComponent from "../../../../tests/unit/mountComponent";
import Treeview from "./Treeview.vue";

const box = vi.hoisted(() => ({ width: 0, height: 0 }));
const drawn = vi.hoisted(() => [] as { root: unknown, settings: unknown }[]);
const reset = vi.hoisted(() => vi.fn());

// The size of the box, which happy-dom does not have
vi.mock("@vueuse/core", async original => ({
    ...await original<object>(),
    useElementSize: () => ({ width: ref(box.width), height: ref(box.height) })
}));
// The tree itself needs SVG functions that happy-dom does not have
vi.mock("unipept-visualizations", async original => ({
    ...await original<object>(),
    Treeview: class {
        reset = reset;
        constructor(public element: HTMLElement, root: unknown, settings: unknown) {
            element.innerHTML = "<svg></svg>";
            drawn.push({ root, settings });
        }
    }
}));

const bacteria = { id: 2, name: "Bacteria", count: 4, selfCount: 1, children: [] };
const root = { id: 1, name: "Organism", count: 4, selfCount: 0, children: [bacteria] };

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

const mountTree = async (given: Record<string, unknown> = {}) => {
    const { wrapper, props } = await mountComponent(Treeview, { ncbiRoot: root, externalControls: true, ...given });
    await nextFrame();
    return {
        props,
        tree: wrapper.vm as unknown as { image?: Element, reset(): void },
        wrapper,
        settings: drawn[0]?.settings as TreeviewSettings
    };
};

describe("Treeview", () => {
    beforeEach(() => {
        Object.assign(box, { width: 1000, height: 500 });
        drawn.length = 0;
        reset.mockReset();
    });

    it("draws the tree once at the size of its box, and gives its image and its reset", async () => {
        const { tree, wrapper, settings } = await mountTree();

        expect(drawn.map(draw => draw.root)).toEqual([root]);
        expect(settings).toMatchObject({ width: 1000, height: 500 });
        expect(tree.image).toBe(wrapper.get(".visualization-container svg").element);
        tree.reset();
        expect(reset).toHaveBeenCalledOnce();
    });

    it("draws the tree of other data", async () => {
        const { props } = await mountTree();

        props.ncbiRoot = bacteria;
        await flushPromises();
        await nextFrame();

        expect(drawn.map(draw => draw.root)).toEqual([root, bacteria]);
    });

    it.each([
        ["has the bar with its buttons over the tree", false, ""],
        ["has no bar when the page has the buttons", true, "none"]
    ])("%s", async (_, externalControls, display) => {
        const { wrapper } = await mountTree({ externalControls });

        expect(wrapper.get<HTMLElement>(".control-bar").element.style.display).toBe(display);
    });

    it("draws nothing in a box without a size", async () => {
        Object.assign(box, { width: 0, height: 0 });

        await mountTree();

        expect(drawn).toEqual([]);
    });

    it("gives each branch its colour", async () => {
        const { settings } = await mountTree({ branchColors: ["#111111", "#222222"] });

        expect((settings.colorProvider as (node: unknown) => string)(bacteria)).toBe("#111111");
    });

    it.each([
        ["sequences, as on the metaproteomics pages", {}, "1 sequence specific to this level<br/>4 sequences specific to this level or lower"],
        ["the unit of the page", { unit: ["protein", "proteins"] }, "1 protein specific to this level<br/>4 proteins specific to this level or lower"]
    ])("counts %s in the tooltip of a node", async (_, props, text) => {
        const { settings } = await mountTree(props);

        expect((settings.getTooltipText as (node: unknown) => string)(bacteria)).toBe(text);
    });
});
