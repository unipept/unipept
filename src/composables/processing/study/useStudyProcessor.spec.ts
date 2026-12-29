import { beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";
import { FilterType } from "@/store/CustomFilterStore";
import { emptyStudy } from "../../../../tests/unit/noOtherRanks";
import useStudyProcessor from "./useStudyProcessor";

const { AnalysisWorker, ComparisonWorker, post, stop } = vi.hoisted(() => ({
    AnalysisWorker: class {}, ComparisonWorker: class {}, post: vi.fn(), stop: vi.fn()
}));

vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => ({ default: AnalysisWorker }));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => ({ default: ComparisonWorker }));
vi.mock("@/composables/useAsyncWebWorker", () => ({
    default: (createWorker: () => object) => ({
        post: (data: unknown, ...onProgress: unknown[]) => post(createWorker().constructor, data, ...onProgress),
        stop: () => stop(createWorker().constructor)
    })
}));

const study = emptyStudy();
const comparison = { species: [], families: [], annotations: { EC: [], GO: [], IPR: [] } };
const config = { filter: false, equate: true, useCrap: true };

describe("useStudyProcessor", () => {
    beforeEach(() => {
        post.mockReset();
        stop.mockReset();
        post.mockImplementation(async worker => worker === AnalysisWorker ? study : comparison);
    });

    it("gives the samples and the settings to the worker, and keeps the study", async () => {
        const processor = useStudyProcessor("https://api.example.org");
        const samples = ["AALTER\nAALTER", new Map([["AALTER", 2]])];
        const filter = reactive({ filter: FilterType.Taxon, name: "Bacteria", data: [2] });

        await processor.analyse(samples, config, filter);

        expect(post).toHaveBeenCalledExactlyOnceWith(AnalysisWorker, {
            samples, filterDuplicates: false, equate: true, tryptic: false, useCrap: true, filter: { taxa: [2] },
            baseUrl: "https://api.example.org"
        }, expect.any(Function));
        // A worker cannot receive the proxies of Vue
        expect(() => structuredClone(post.mock.calls[0][1])).not.toThrow();
        expect(processor.study.value).toBe(study);
    });

    it("compares two groups of samples of a study without a new analysis", async () => {
        const processor = useStudyProcessor();
        await processor.analyse([], config);

        await processor.compare(study, [0, 1], [2, 3]);

        expect(post).toHaveBeenCalledTimes(2);
        expect(post).toHaveBeenLastCalledWith(ComparisonWorker, { study, first: [0, 1], second: [2, 3], pathways: undefined });
        expect(processor.comparison.value).toBe(comparison);
    });

    it("loads the pathways while the comparison is under way", async () => {
        const processor = useStudyProcessor();
        await processor.analyse([], config);
        const pathways = new Map([["1.1.1.1", ["map1"]]]);

        await processor.compare(study, [0, 1], [2, 3], async () => pathways);

        expect(post).toHaveBeenLastCalledWith(ComparisonWorker, { study, first: [0, 1], second: [2, 3], pathways });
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

        const comparisons = [processor.compare(study, [0, 1], [2, 3]), processor.compare(study, [0, 2], [1, 3])];
        const lastComparison = { ...comparison };
        await vi.waitFor(() => expect(answers).toHaveLength(4));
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

        const work = [processor.analyse([], config), processor.compare(study, [0, 1], [2, 3])];
        await vi.waitFor(() => expect(answers).toHaveLength(2));
        for (const place of places) {
            answers[place](place === 0 ? { ...study } : comparison);
            await work[place];
        }

        expect(processor.comparison.value).toBeUndefined();
    });

    it("tells how far the last analysis is", async () => {
        const processor = useStudyProcessor();
        const answers = answerLater();
        const progress = { step: "taxa", number: 3, steps: 4, count: { done: 1, total: 2 } };

        const first = processor.analyse([], config);
        expect(processor.progress.value).toBeUndefined();
        post.mock.calls[0][2](progress);
        expect(processor.progress.value).toBe(progress);
        const second = processor.analyse([], config);
        expect(processor.progress.value).toBeUndefined();

        answers.forEach(answer => answer(study));
        await Promise.all([first, second]);
    });

    it("stops the earlier analysis when a new one starts", async () => {
        const processor = useStudyProcessor();
        const answers = answerLater();

        const first = processor.analyse([], config);
        stop.mockClear();
        const second = processor.analyse([], config);

        expect(stop).toHaveBeenCalledExactlyOnceWith(AnalysisWorker);
        answers[1](study);
        await second;
        answers[0](study);
        await first;
    });

    it("tells whether an analysis is under way, also after one that failed", async () => {
        const processor = useStudyProcessor();
        const answers = answerLater();

        const analysis = processor.analyse([], config);
        expect(processor.isAnalysing.value).toBe(true);
        answers[0](Promise.reject("Request failed: 500"));

        await expect(analysis).rejects.toBe("Request failed: 500");
        expect(processor.isAnalysing.value).toBe(false);
    });

    it("forgets the study and its comparison, and what is still under way", async () => {
        const processor = useStudyProcessor();
        await processor.analyse([], config);
        await processor.compare(study, [0, 1], [2, 3]);
        const answers = answerLater();
        const work = [processor.compare(study, [0, 2], [1, 3])];
        await vi.waitFor(() => expect(answers).toHaveLength(1));
        work.push(processor.analyse([], config));
        post.mock.lastCall![2]({ step: "calculation", number: 4, steps: 4 });
        stop.mockClear();

        processor.clear();

        expect(stop).toHaveBeenCalledExactlyOnceWith(AnalysisWorker);
        expect(processor.isAnalysing.value).toBe(false);
        expect(processor.progress.value).toBeUndefined();
        answers[0](comparison);
        answers[1](study);
        await Promise.all(work);
        expect(processor.study.value).toBeUndefined();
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
