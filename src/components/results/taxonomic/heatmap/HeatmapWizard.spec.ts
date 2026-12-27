// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { h } from "vue";
import { flushPromises } from "@vue/test-utils";
import CountTable from "@/logic/processors/CountTable";
import { ShareableMap } from "shared-memory-datastructures";
import mountComponent from "../../../../../tests/unit/mountComponent";
import HeatmapWizard from "./HeatmapWizard.vue";

const items = [{ name: "Bacteroides", peptides: ["AALTER"] }, { name: "Blautia", peptides: ["MDGTEYIIVK"] }];

vi.mock("./DataSourceSelect.vue", () => ({ default: {
    emits: ["update:modelValue"],
    setup: (_: unknown, { emit }: { emit: (event: string, value: unknown) => void }) => () =>
        h("button", { onClick: () => emit("update:modelValue", items) }, "Choose the items")
} }));
vi.mock("./Heatmap.vue", () => ({ default: {
    props: ["data"],
    setup: (props: { data: number[][] }) => () => h("output", JSON.stringify(props.data))
} }));

it("counts a peptide as often as it is in the sample", async () => {
    const counts = new ShareableMap<string, number>();
    counts.set("AALTER", 4).set("MDGTEYIIVK", 1);
    const { page } = await mountComponent(HeatmapWizard, { analysis: { peptidesTable: new CountTable(counts) } });
    const click = async (text: string) => {
        await page.findAll("button").filter(button => button.text().toLowerCase() === text).at(-1)!.trigger("click");
        await flushPromises();
    };

    await click("choose the items");
    await click("next");
    await click("choose the items");
    await click("next");
    await click("next");

    // Divided by the highest number
    expect(JSON.parse(page.get("output").text())).toEqual([[1, 0], [0, 0.25]]);
});
