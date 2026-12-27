import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShareableMap } from "shared-memory-datastructures";
import { reactive } from "vue";
import { FilterType } from "@/store/CustomFilterStore";
import useStudyProcessor from "./useStudyProcessor";

const { AnalysisWorker, ComparisonWorker, post } = vi.hoisted(() => ({
    AnalysisWorker: class {}, ComparisonWorker: class {}, post: vi.fn()
}));

vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => ({ default: AnalysisWorker }));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => ({ default: ComparisonWorker }));
vi.mock("@/composables/useAsyncWebWorker", () => ({
    default: (createWorker: () => object) => ({ post: (data: unknown) => post(createWorker().constructor, data) })
}));

const study = { peptides: [], nearMisses: new Map(), species: new Map(), families: new Map() };
const comparison = { species: [], families: [], annotations: { EC: [], GO: [], IPR: [] } };
const config = { equate: true, useCrap: true };

describe("useStudyProcessor", () => {
    beforeEach(() => {
        post.mockReset();
        post.mockImplementation(async worker => worker === AnalysisWorker ? study : comparison);
    });

    it("gives the samples and the settings to the worker, and keeps the study", async () => {
        const processor = useStudyProcessor("https://api.example.org");
        const samples = [new Map([["AALTER", 2]])];
        const filter = reactive({ filter: FilterType.Taxon, name: "Bacteria", data: [2] });

        await processor.analyse(samples, config, filter);

        expect(post).toHaveBeenCalledExactlyOnceWith(AnalysisWorker, {
            samples, ...config, tryptic: false, filter: { taxa: [2] }, baseUrl: "https://api.example.org"
        });
        // A worker cannot receive the proxies of Vue
        expect(() => structuredClone(post.mock.calls[0][1])).not.toThrow();
        expect(processor.study.value).toBe(study);
    });

    it("gives the peptides of a ShareableMap to the worker", async () => {
        const sample = new ShareableMap<string, number>();
        sample.set("AALTER", 2);

        await useStudyProcessor().analyse([sample], config);

        // What the worker receives
        expect(structuredClone(post.mock.calls[0][1]).samples).toEqual([new Map([["AALTER", 2]])]);
    });

    it("compares two groups of samples without a new analysis", async () => {
        const processor = useStudyProcessor();
        await processor.analyse([], config);

        await processor.compare([0, 1], [2, 3]);

        expect(post).toHaveBeenCalledTimes(2);
        expect(post).toHaveBeenLastCalledWith(ComparisonWorker, { study, first: [0, 1], second: [2, 3] });
        expect(processor.comparison.value).toBe(comparison);
    });

    /** Every request gets its answer when it is given here, in any order. */
    const answerLater = () => {
        const answers: ((answer: unknown) => void)[] = [];
        post.mockImplementation(() => new Promise(resolve => answers.push(resolve)));
        return answers;
    };

    it("keeps the last study and the last comparison, also when an earlier one takes longer", async () => {
        const processor = useStudyProcessor();
        const answers = answerLater();

        const analyses = [processor.analyse([], config), processor.analyse([], config)];
        const last = { ...study };
        answers[1](last);
        answers[0](study);
        await Promise.all(analyses);
        expect(processor.study.value).toBe(last);

        const comparisons = [processor.compare([0, 1], [2, 3]), processor.compare([0, 2], [1, 3])];
        const lastComparison = { ...comparison };
        answers[3](lastComparison);
        answers[2](comparison);
        await Promise.all(comparisons);
        expect(processor.comparison.value).toBe(lastComparison);
    });

    it.each([
        { order: "before", places: [1, 0] }, { order: "after", places: [0, 1] }
    ])("forgets a comparison of the earlier study that ends $order the new study", async ({ places }) => {
        const processor = useStudyProcessor();
        await processor.analyse([], config);
        const answers = answerLater();

        const work = [processor.analyse([], config), processor.compare([0, 1], [2, 3])];
        for (const place of places) {
            answers[place](place === 0 ? { ...study } : comparison);
            await work[place];
        }

        expect(processor.comparison.value).toBeUndefined();
    });

    it("rejects when a worker fails, and keeps the earlier study", async () => {
        const processor = useStudyProcessor();
        await processor.analyse([], config);
        post.mockRejectedValueOnce("Request failed: 500");

        await expect(processor.analyse([], config)).rejects.toBe("Request failed: 500");
        expect(processor.study.value).toBe(study);
    });

    it("does not reject when an earlier analysis fails after the last one is there", async () => {
        const processor = useStudyProcessor();
        const answers = answerLater();
        const analyses = [processor.analyse([], config), processor.analyse([], config)];

        answers[1](study);
        await analyses[1];
        answers[0](Promise.reject("Request failed: 500"));

        await expect(analyses[0]).resolves.toBeUndefined();
        expect(processor.study.value).toBe(study);
    });
});
