// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import mountComponent from "../../../../tests/unit/mountComponent";
import { shareRows } from "../../../../tests/unit/studyReport";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import ShareList from "./ShareList.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);

const items = (count: number) => Array.from({ length: count }, (_, id) => ({ id, name: `Item ${id}`, averages: [0.1, 0.2] }));

describe("ShareList", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        const project = useProjectAnalysisStore();
        for (const name of ["Healthy", "Ill"]) {
            project.addAnalysis(project.addGroup(name), "1", "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    });

    it("shows five on a page, below the names of the groups", async () => {
        const { page, props } = await mountComponent(ShareList, { items: items(7) });

        expect(page.findAll("thead th").map(name => name.text())).toEqual(["Healthy", "Ill"]);
        expect(shareRows(page)).toEqual([0, 1, 2, 3, 4].map(id => `Item ${id} 10% → 20%`));
        await page.get("[aria-label='Next page']").trigger("click");
        expect(shareRows(page)).toEqual(["Item 5 10% → 20%", "Item 6 10% → 20%"]);

        props.items = items(5);
        await nextTick();
        expect(shareRows(page)).toHaveLength(5);
        expect(page.find("button").exists()).toBe(false);
    });

    it("marks the clear changes only, and writes a species in italics", async () => {
        const { page } = await mountComponent(ShareList, { items: [
            { id: 1, name: "A", isSpecies: true, averages: [0.1, 0.2], change: { change: 1, isClear: true } },
            { id: 2, name: "B", averages: [0.1, 0.2], change: { change: 1, isClear: false }, note: "2 times more" }
        ] });

        expect(page.findAll(".change-mark")).toHaveLength(1);
        expect(page.findAll("em").map(item => item.text())).toEqual(["A"]);
        expect(shareRows(page)).toEqual(["A 10% → 20%", "B 10% → 20% (2 times more)"]);
    });
});
