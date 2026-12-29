import { beforeEach, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import useStudyStore from "@/store/StudyStore";
import useComparedSamples from "./useComparedSamples";

vi.mock("lru-cache-idb", () => import("../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);

beforeEach(() => {
    setActivePinia(createPinia());
    const project = useProjectAnalysisStore();
    for (const name of ["before", "after"]) {
        const group = project.addGroup(name);
        for (const measurement of [1, 2, 3, 4]) {
            project.addAnalysis(group, `fermentor_${name}_${measurement}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    }
});

it("gives the samples a short name, those of the first group first", () => {
    const samples = useComparedSamples().value;

    expect(samples.map(({ shortName }) => shortName).slice(0, 5)).toEqual(["before_1", "before_2", "before_3", "before_4", "after_1"]);
    expect(samples.map(({ second }) => second)).toEqual([false, false, false, false, true, true, true, true]);
});

it("tells for combined samples how many others there are, also when all are combined", () => {
    const study = useStudyStore();
    study.sources = Object.fromEntries(study.groups.flatMap(({ analyses }) => analyses.map(({ id }, i) => [id, i < 2 ? 1 : 2])));

    expect(useComparedSamples().value.map(({ name, shortName }) => [name, shortName])).toEqual([
        ["fermentor_before_1 + 1 other", "before_1 + 1 other"], ["fermentor_before_3 + 1 other", "before_3 + 1 other"],
        ["fermentor_after_1 + 1 other", "after_1 + 1 other"], ["fermentor_after_3 + 1 other", "after_3 + 1 other"]
    ]);
});
