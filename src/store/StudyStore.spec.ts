import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { calls, resetFakes } from "../../tests/unit/analysisFakes";
import { enzymes, pathways, pathwayPilot } from "../../tests/unit/fakePathwayPilot";
import FakeWorker from "../../tests/unit/FakeWorker";
import { emptyStudy } from "../../tests/unit/noOtherRanks";
import { TIME_LIMIT } from "@/logic/communicators/Patience";
import { enzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { AnalysisConfig } from "./AnalysisConfig";
import { AnalysisStatus } from "./AnalysisStatus";
import useCustomFilterStore, { FilterType, UNIPROT_ID } from "./CustomFilterStore";
import usePathwayPilotMappingStore from "./PathwayPilotMappingStore";
import useProjectAnalysisStore from "./ProjectAnalysisStore";
import useStudyStore from "./StudyStore";

vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../tests/unit/fakePathwayPilot"));
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../tests/unit/FakeWorker"));

const config: AnalysisConfig = { equate: true, filter: false, useCrap: false, database: UNIPROT_ID };
const study = { ...emptyStudy(10), peptides: [{ amounts: Array(10).fill(1) }] };
const comparison = { species: [], families: [], annotations: { EC: [], GO: [], IPR: [] } };

describe("StudyStore", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
        pathwayPilot.failing = false;
    });

    /** A project with two groups of two samples, or more. */
    const openProject = (extraSamples = 0) => {
        const project = useProjectAnalysisStore();
        for (const name of ["Healthy", "Ill"]) {
            const group = project.addGroup(name);
            project.addAnalysis(group, `${name} 1`, "AALTER\nAALTER", config);
            project.addAnalysis(group, `${name} 2`, "MDGTEYIIVK", config);
            for (let i = 0; i < extraSamples; i++) {
                project.addAnalysis(group, `${name} ${i + 3}`, "AALTER", config);
            }
        }
        return project;
    };
    const lastWorker = () => FakeWorker.started.at(-1)!;
    /** The comparison follows on the analysis, after the pathways are loaded. */
    const comparisonStarts = () => vi.waitFor(() => expect(FakeWorker.started).toHaveLength(2));
    const analysedStudy = async () => {
        const store = useStudyStore();
        const analysis = store.analyse();
        lastWorker().answer(study);
        await analysis;
        return store;
    };

    it("analyses the samples of all groups together", async () => {
        openProject();
        const store = useStudyStore();
        expect(store.status).toBe(AnalysisStatus.Pending);

        const analysis = store.analyse();

        expect(store.status).toBe(AnalysisStatus.Running);
        expect(lastWorker().received).toMatchObject({
            samples: ["AALTER\nAALTER", "MDGTEYIIVK", "AALTER\nAALTER", "MDGTEYIIVK"],
            filterDuplicates: false, equate: true, tryptic: false, useCrap: false, filter: undefined
        });
        lastWorker().answer(study);
        await analysis;
        expect(store.status).toBe(AnalysisStatus.Finished);
        expect(store.study).toEqual(study);
    });

    it("uses the filter of the project", () => {
        const project = openProject();
        const database = useCustomFilterStore().addFilter({ filter: FilterType.Taxon, name: "Bacteria", data: [2] });
        project.groups[0].analyses[0].config = { ...config, database };

        useStudyStore().analyse();

        expect(lastWorker().received).toMatchObject({ filter: { taxa: [2] } });
    });

    it("does not analyse a project without samples", async () => {
        const store = useStudyStore();

        await store.analyse();

        expect(FakeWorker.started).toHaveLength(0);
        expect(store.status).toBe(AnalysisStatus.Pending);
    });

    it("analyses once, also when two pages ask for it, which both wait for the study", async () => {
        openProject();
        const store = useStudyStore();

        store.analyse();
        const second = store.analyse();
        lastWorker().answer(study);
        await second;
        expect(store.study).toEqual(study);
        await store.analyse();

        expect(FakeWorker.started).toHaveLength(1);
    });

    it("keeps the error of an analysis that failed, until the next one", async () => {
        vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
        openProject();
        const store = useStudyStore();
        const analysis = store.analyse();

        lastWorker().fail("Request failed: 500");
        await analysis;

        expect(store.status).toBe(AnalysisStatus.Failed);
        expect(store.analysisError).toBe("Request failed: 500");

        store.analyse();
        expect(store.status).toBe(AnalysisStatus.Running);
        expect(store.analysisError).toBe("");
    });

    describe("comparison", () => {
        const comparedStudy = async () => {
            const project = openProject(1);
            const store = await analysedStudy();
            const compared = store.compare();
            await comparisonStarts();
            lastWorker().answer(comparison);
            await compared;
            return { project, store };
        };

        it("compares the first two groups, after the analysis of the study", async () => {
            openProject(1);
            const store = useStudyStore();

            const compared = store.compare();
            lastWorker().answer(study);
            await comparisonStarts();
            expect(store.status).toBe(AnalysisStatus.Running);
            lastWorker().answer(comparison);
            await compared;

            expect(lastWorker().received).toEqual({
                study, first: [0, 1, 2], second: [3, 4, 5],
                pathways: enzymePathways(enzymes, pathways)
            });
            expect(store.lacksPathways).toBe(false);
            expect(store.comparison).toEqual(comparison);
            expect(store.status).toBe(AnalysisStatus.Finished);
        });

        it("compares without the pathways when these cannot be loaded, and can try again", async () => {
            const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
            pathwayPilot.failing = true;
            const { store } = await comparedStudy();
            expect(lastWorker().received).toMatchObject({ pathways: undefined });
            expect(store.comparison).toEqual(comparison);
            expect(store.lacksPathways).toBe(true);
            expect(warn).toHaveBeenCalledOnce();
            warn.mockRestore();

            pathwayPilot.failing = false;
            const compared = store.compare();
            await vi.waitFor(() => expect(FakeWorker.started).toHaveLength(3));
            lastWorker().answer(comparison);
            await compared;

            expect(store.lacksPathways).toBe(false);
        });

        it("does not wait longer than a minute for the pathways", async () => {
            vi.useFakeTimers();
            const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
            openProject(1);
            const store = await analysedStudy();
            vi.spyOn(usePathwayPilotMappingStore(), "fetchMappings").mockReturnValue(new Promise(() => undefined));

            store.compare();
            await vi.advanceTimersByTimeAsync(TIME_LIMIT - 1);
            expect(store.lacksPathways).toBe(false);
            await vi.advanceTimersByTimeAsync(1);
            expect(store.lacksPathways).toBe(true);
            expect(lastWorker().received).toMatchObject({ pathways: undefined });
            warn.mockRestore();
            vi.useRealTimers();
        });

        it("compares the chosen groups without the samples that are left out", async () => {
            const project = openProject(2);
            const store = await analysedStudy();
            const [healthy, ill] = project.groups;
            store.choose(ill.id, healthy.id);
            store.leftOut = [healthy.analyses[1].id];

            store.compare();
            await comparisonStarts();

            expect(lastWorker().received).toMatchObject({ first: [4, 5, 6, 7], second: [0, 2, 3] });
        });

        it("compares the samples of the same person or culture as one", async () => {
            const project = openProject(2);
            const store = await analysedStudy();
            const [first, second, third] = project.groups[0].analyses;
            store.sources = { [first.id]: 1, [third.id]: 1, [second.id]: 2 };
            expect(store.firstSamples).toEqual([
                { id: first.id, name: "Healthy 1 + 1 other", members: [first.id, third.id] },
                { id: second.id, name: "Healthy 2", members: [second.id] },
                expect.objectContaining({ name: "Healthy 4" })
            ]);

            store.compare();
            await comparisonStarts();

            expect(lastWorker().received).toMatchObject({ first: [0, 1, 3], second: [4, 5, 6, 7] });
            expect((lastWorker().received as { study: typeof study }).study.peptides[0].amounts.slice(0, 4)).toEqual([2, 1, 1, 1]);
        });

        it("needs three persons or cultures in each group for a test", () => {
            const project = openProject(1);
            const store = useStudyStore();
            expect(store.canTest).toBe(true);

            const [first, second] = project.groups[0].analyses;
            store.sources = { [first.id]: 1, [second.id]: 1 };

            expect([store.canCompare, store.canTest]).toEqual([true, false]);
        });

        it("starts with the first two groups that have samples", () => {
            const project = useProjectAnalysisStore();
            project.addGroup("Empty");
            openProject();
            const store = useStudyStore();
            const [, healthy, ill] = project.groups;
            const names = store.groups.map(group => group.name);

            expect(names).toEqual(["Healthy", "Ill"]);
            expect([store.firstGroup?.id, store.secondGroup?.id]).toEqual([healthy.id, ill.id]);
        });

        it("chooses other groups when a chosen group is removed", () => {
            const project = openProject();
            const store = useStudyStore();
            store.choose(project.groups[1].id, project.groups[0].id);

            project.removeGroup(project.groups[1].id);

            expect(store.firstGroup?.id).toBe(project.groups[0].id);
            expect(store.secondGroup).toBeUndefined();
            expect(store.canCompare).toBe(false);

            const recovered = project.addGroup("Recovered");
            project.addAnalysis(recovered, "Recovered 1", "AALTER", config);
            expect([store.firstGroup?.name, store.secondGroup?.name]).toEqual(["Healthy", "Recovered"]);
        });

        it("forgets what was chosen for samples that are gone", async () => {
            const project = openProject();
            const store = useStudyStore();
            const [healthy, ill] = project.groups;
            const [gone, stays] = [healthy.analyses[0].id, ill.analyses[0].id];
            store.leftOut = [gone, stays];
            store.sources = { [gone]: 1, [stays]: 2 };

            project.removeGroup(healthy.id);
            await nextTick();

            expect(store.leftOut).toEqual([stays]);
            expect(store.sources).toEqual({ [stays]: 2 });
        });

        it("compares groups with fewer than three samples too, to show what is there", async () => {
            openProject();
            const store = useStudyStore();

            const compared = store.compare();
            lastWorker().answer(study);
            await comparisonStarts();
            expect(store.isReady).toBe(false);
            lastWorker().answer(comparison);
            await compared;

            expect([store.canCompare, store.canTest, store.isReady]).toEqual([true, false, true]);
            expect(store.status).toBe(AnalysisStatus.Finished);
        });

        it.each([
            { choice: "the same group twice", apply: (store: ReturnType<typeof useStudyStore>) => {
                store.choose(store.firstGroup!.id, store.firstGroup!.id);
            } },
            { choice: "no samples of a group", apply: (store: ReturnType<typeof useStudyStore>) => {
                store.leftOut = store.firstSamples.map(({ id }) => id);
            } }
        ])("cannot compare $choice", ({ apply }) => {
            openProject(1);
            const store = useStudyStore();
            expect([store.canCompare, store.canTest]).toEqual([true, true]);

            apply(store);

            expect([store.canCompare, store.canTest]).toEqual([false, false]);
        });

        it("compares the groups that are chosen when the analysis is ready", async () => {
            const project = openProject(1);
            const [healthy, ill] = project.groups;
            const store = useStudyStore();
            const compared = store.compare();

            store.choose(ill.id, healthy.id);
            lastWorker().answer(study);
            await comparisonStarts();
            lastWorker().answer(comparison);
            await compared;

            expect(lastWorker().received).toMatchObject({ first: [3, 4, 5], second: [0, 1, 2] });
        });

        it("cannot compare a sample without a match, until it is left out", async () => {
            openProject(2);
            const store = useStudyStore();
            const compared = store.compare();
            const amounts = [1, 1, 0, 1, 1, 1, 1, 1];
            lastWorker().answer({ ...study, peptides: [{ amounts }, { amounts: amounts.map(amount => amount * 2) }] });
            await compared;

            expect(FakeWorker.started).toHaveLength(1);
            expect(store.samplesWithoutMatch.map(({ name }) => name)).toEqual(["Healthy 3"]);
            expect([store.canCompare, store.canTest]).toEqual([false, false]);

            store.leftOut = [store.samplesWithoutMatch[0].id];
            expect([store.canCompare, store.canTest]).toEqual([true, true]);
        });

        it("forgets the comparison, but not the study, when the choice changes", async () => {
            const { store } = await comparedStudy();

            store.leftOut = [store.secondSamples[0].id];

            expect(store.comparison).toBeUndefined();
            expect(store.study).toEqual(study);
        });

        it("forgets the comparison when samples are combined", async () => {
            const { store } = await comparedStudy();
            const [first, second] = store.firstSamples;

            store.sources = { [first.id]: 1, [second.id]: 1 };

            expect(store.comparison).toBeUndefined();
        });

        it("keeps the error of a comparison that failed, until the choice changes", async () => {
            vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
            openProject(1);
            const store = await analysedStudy();
            const compared = store.compare();
            await comparisonStarts();
            lastWorker().fail("Every sample needs an amount");
            await compared;
            expect(store.status).toBe(AnalysisStatus.Failed);
            expect(store.analysisError).toBe("Every sample needs an amount");

            store.leftOut = [store.firstSamples[0].id];

            expect(store.status).toBe(AnalysisStatus.Finished);
        });
    });

    it("keeps duplicates in the samples that filter them, and counts these samples again", async () => {
        resetFakes();
        const project = openProject();
        project.groups[0].analyses[1].config = { ...config, filter: true, tryptic: true };

        await useStudyStore().keepDuplicates();

        expect(project.groups[0].analyses[1].config).toEqual({ ...config, filter: false, tryptic: true });
        expect(calls).toEqual(["import Healthy 2"]);
    });

    describe("changes", () => {
        type Project = ReturnType<typeof openProject>;
        const changeSettings = (settings: Partial<AnalysisConfig>, sample = 0) => (project: Project) => {
            const analysis = project.groups[0].analyses[sample];
            analysis.config = { ...analysis.config, ...settings };
        };

        it.each([
            { change: "a new sample", apply: (project: Project) =>
                project.addAnalysis(project.groups[1].id, "Ill 3", "AALTER", config) },
            { change: "a removed sample", apply: (project: Project) =>
                project.groups[0].removeAnalysis(project.groups[0].analyses[0].id) },
            { change: "another setting for duplicate peptides", apply: changeSettings({ filter: true }) },
            { change: "another setting for I and L", apply: changeSettings({ equate: false }) },
            { change: "another setting for tryptic peptides", apply: changeSettings({ tryptic: true }) },
            { change: "another setting for contaminants", apply: changeSettings({ useCrap: true }) },
            { change: "another filter", apply: (project: Project) => {
                const filter = { filter: FilterType.Taxon, name: "Bacteria", data: [2] };
                changeSettings({ database: useCustomFilterStore().addFilter(filter) })(project);
            } },
            { change: "a closed project", apply: (project: Project) => project.clear() }
        ])("forgets the study after $change", async ({ apply }) => {
            const project = openProject();
            const store = await analysedStudy();

            apply(project);

            expect(store.study).toBeUndefined();
            expect(store.status).toBe(AnalysisStatus.Pending);
        });

        it.each([
            { change: "another name of a sample", apply: (project: Project) => {
                project.groups[0].analyses[0].name = "Healthy A";
            } },
            { change: "the same settings again", apply: changeSettings({}) },
            { change: "the default setting for tryptic peptides", apply: changeSettings({ tryptic: false }) },
            { change: "another setting of a sample that is not the first", apply: changeSettings({ equate: false }, 1) }
        ])("keeps the study after $change", async ({ apply }) => {
            const project = openProject();
            const store = await analysedStudy();

            apply(project);

            expect(store.study).toEqual(study);
        });

        it("forgets the study when the organisms of the filter change, but not when its name changes", async () => {
            const project = openProject();
            const filters = useCustomFilterStore();
            const database = filters.addFilter({ filter: FilterType.Taxon, name: "Bacteria", data: [2] });
            changeSettings({ database })(project);
            const store = await analysedStudy();

            filters.updateFilterById(database, { filter: FilterType.Taxon, name: "Only bacteria", data: [2] });
            expect(store.study).toEqual(study);

            filters.updateFilterById(database, { filter: FilterType.Taxon, name: "Only bacteria", data: [2, 2157] });
            expect(store.study).toBeUndefined();
        });

        it("forgets the error of an analysis that failed", async () => {
            vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
            const project = openProject();
            const store = useStudyStore();
            const analysis = store.analyse();
            lastWorker().fail("Request failed: 500");
            await analysis;

            changeSettings({ equate: false })(project);

            expect(store.status).toBe(AnalysisStatus.Pending);
            expect(store.analysisError).toBe("");
        });

        it("stops an analysis that is under way, so that a new one can start at once", async () => {
            const project = openProject();
            const store = useStudyStore();
            const overtaken = store.analyse();

            changeSettings({ equate: false })(project);
            const analysis = store.analyse();
            await overtaken;

            expect(FakeWorker.started.map(worker => worker.isStopped)).toEqual([true, false]);
            expect(store.status).toBe(AnalysisStatus.Running);
            expect(lastWorker().received).toMatchObject({ equate: false });
            lastWorker().answer(study);
            await analysis;
            expect(store.status).toBe(AnalysisStatus.Finished);
        });
    });

    it.each([
        { settings: {}, differ: false },
        { settings: { tryptic: false }, differ: false },
        { settings: { filter: true }, differ: true },
        { settings: { tryptic: true }, differ: true },
        { settings: { equate: false }, differ: true },
        { settings: { useCrap: true }, differ: true },
        { settings: { database: "another" }, differ: true }
    ])("tells whether the samples have different settings: $settings", ({ settings, differ }) => {
        const project = openProject();

        project.groups[1].analyses[1].config = { ...config, ...settings };

        expect(useStudyStore().settingsDiffer).toBe(differ);
    });
});
