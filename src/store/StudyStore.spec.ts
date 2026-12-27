import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import FakeWorker from "../../tests/unit/FakeWorker";
import type { AnalysisConfig } from "./AnalysisConfig";
import { AnalysisStatus } from "./AnalysisStatus";
import useCustomFilterStore, { FilterType, UNIPROT_ID } from "./CustomFilterStore";
import useProjectAnalysisStore from "./ProjectAnalysisStore";
import useStudyStore from "./StudyStore";

vi.mock("@/store/SingleAnalysisStore", async () =>
    (await import("../../tests/unit/analysisFakes")).fakeSingleAnalysisStoreModule);
vi.mock("@/composables/workers/studyAnalysis.worker.ts?worker&inline", () => import("../../tests/unit/FakeWorker"));
vi.mock("@/composables/workers/studyComparison.worker.ts?worker&inline", () => import("../../tests/unit/FakeWorker"));

const config: AnalysisConfig = { equate: true, filter: true, useCrap: false, database: UNIPROT_ID };
const study = { peptides: [], nearMisses: new Map(), species: new Map(), families: new Map() };
const comparison = { species: [], families: [], annotations: { EC: [], GO: [], IPR: [] } };

describe("StudyStore", () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        FakeWorker.started.length = 0;
    });

    /** A project with two groups of two samples. */
    const openProject = () => {
        const project = useProjectAnalysisStore();
        for (const name of ["Healthy", "Ill"]) {
            const group = project.addGroup(name);
            project.addAnalysis(group, `${name} 1`, "AALTER\nAALTER", config);
            project.addAnalysis(group, `${name} 2`, "MDGTEYIIVK", config);
        }
        return project;
    };
    const lastWorker = () => FakeWorker.started.at(-1)!;
    const analysedStudy = async () => {
        const store = useStudyStore();
        const analysis = store.analyse();
        lastWorker().answer(study);
        await analysis;
        return store;
    };

    it("analyses the samples of all groups together, with every peptide as often as it is measured", async () => {
        openProject();
        const store = useStudyStore();
        expect(store.status).toBe(AnalysisStatus.Pending);

        const analysis = store.analyse();

        expect(store.status).toBe(AnalysisStatus.Running);
        expect(lastWorker().received).toMatchObject({
            // The setting that counts every peptide once is on, but a study needs the amounts
            samples: ["AALTER\nAALTER", "MDGTEYIIVK", "AALTER\nAALTER", "MDGTEYIIVK"],
            equate: true, tryptic: false, useCrap: false, filter: undefined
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

    it("analyses once, also when two pages ask for it", async () => {
        openProject();
        const store = useStudyStore();

        const analyses = [store.analyse(), store.analyse()];
        lastWorker().answer(study);
        await Promise.all(analyses);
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

    it("compares two groups of samples by their ids", async () => {
        const project = openProject();
        const store = await analysedStudy();
        const [healthy, ill] = project.groups.map(group => group.analyses.map(({ id }) => id));

        const compared = store.compare(ill, [healthy[1], healthy[0]]);
        lastWorker().answer(comparison);
        await compared;

        expect(lastWorker().received).toEqual({ study, first: [2, 3], second: [1, 0] });
        expect(store.comparison).toEqual(comparison);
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
            { change: "the setting that counts every peptide once", apply: changeSettings({ filter: false }) },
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
        { settings: { tryptic: false, filter: false }, differ: false },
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
