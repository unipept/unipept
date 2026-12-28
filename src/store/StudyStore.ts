import { defineStore } from "pinia";
import { computed, ref, toRaw, watch } from "vue";
import { apiFilter } from "@/composables/communication/unipept/apiFilter";
import useStudyProcessor from "@/composables/processing/study/useStudyProcessor";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import { enzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { studyParts } from "@/logic/processors/study/StudyParts";
import useCustomFilterStore from "@/store/CustomFilterStore";
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";

/** The number of samples that a group needs, to tell a real difference from chance. */
export const MIN_TESTED_SAMPLES = 3;

/**
 * The analysis of all samples of the open project together, and the comparison of the two chosen groups. Both are
 * forgotten as soon as the samples or the settings of the study change, and the comparison also when the choice does.
 */
const useStudyStore = defineStore("studyStore", () => {
    const project = useProjectAnalysisStore();
    const customFilterStore = useCustomFilterStore();
    const pathwayStore = usePathwayPilotMappingStore();

    const {
        study, comparison, progress, isAnalysing, isComparing,
        analyse: processStudy, compare: processComparison, clear, clearComparison
    } = useStudyProcessor();
    const analysisError = ref("");

    const samples = computed(() => project.groups.flatMap(group => group.analyses));

    /** All samples are analysed with the settings of the first one, because the results must be comparable. */
    const config = computed(() => samples.value[0]?.config);
    const filter = computed(() => config.value && customFilterStore.getFilterById(config.value.database));
    // Without its name, which the user can change
    const filterContent = computed(() => JSON.stringify(apiFilter(toRaw(filter.value))));

    const settingsDiffer = computed(() => new Set(
        samples.value.map(({ config: { filter, equate, tryptic = false, useCrap, database } }) =>
            [filter, equate, tryptic, useCrap, database].join()
        )
    ).size > 1);

    /** The groups that can be chosen. */
    const groups = computed(() => project.groups.filter(group => !group.empty));
    /** The ids of the groups that the user chose. */
    const firstChoice = ref<string>();
    const secondChoice = ref<string>();
    /** The groups to compare: the first two of the project, until the user chooses others. */
    const firstGroup = computed(() =>
        groups.value.find(({ id }) => id === firstChoice.value) ?? groups.value[0]);
    const secondGroup = computed(() =>
        groups.value.find(({ id }) => id === secondChoice.value)
            ?? groups.value.find(({ id }) => id !== firstGroup.value?.id));

    const choose = (first: string, second: string) => {
        firstChoice.value = first;
        secondChoice.value = second;
    };

    /** The ids of the samples that do not take part in the comparison. */
    const leftOut = ref<string[]>([]);
    const takingPart = (group?: GroupAnalysisStore) =>
        group?.analyses.filter(({ id }) => !leftOut.value.includes(id)) ?? [];
    const firstSamples = computed(() => takingPart(firstGroup.value));
    const secondSamples = computed(() => takingPart(secondGroup.value));

    /** The samples that take part, but have no peptide with a match. They are known after the analysis. */
    const samplesWithoutMatch = computed(() => {
        const peptides = study.value?.peptides;
        return peptides ? [...firstSamples.value, ...secondSamples.value].filter(sample => {
            const place = samples.value.findIndex(({ id }) => id === sample.id);
            return !peptides.some(({ amounts }) => amounts[place] > 0);
        }) : [];
    });

    const canCompare = computed(() => firstGroup.value?.id !== secondGroup.value?.id
        && firstSamples.value.length > 0 && secondSamples.value.length > 0
        && samplesWithoutMatch.value.length === 0);
    /** Whether the groups have enough samples to say which changes are clear. */
    const canTest = computed(() => canCompare.value
        && Math.min(firstSamples.value.length, secondSamples.value.length) >= MIN_TESTED_SAMPLES);

    /** The places of the samples of both groups in the study. */
    const places = computed(() => {
        const ids = samples.value.map(({ id }) => id);
        return [firstSamples, secondSamples].map(group => group.value.map(({ id }) => ids.indexOf(id)));
    });

    /** What the compared samples are made of, as soon as the study is analysed. */
    const parts = computed(() => study.value && studyParts(study.value, places.value[0], places.value[1]));

    const status = computed(() => {
        if (isAnalysing.value || isComparing.value) {
            return AnalysisStatus.Running;
        }
        if (analysisError.value) {
            return AnalysisStatus.Failed;
        }
        return study.value ? AnalysisStatus.Finished : AnalysisStatus.Pending;
    });

    /** Whether everything that can be known about the chosen groups is there. */
    const isReady = computed(() => status.value === AnalysisStatus.Finished && canCompare.value
        && (!canTest.value || comparison.value !== undefined));

    const keepError = async (work: () => Promise<void>) => {
        analysisError.value = "";
        try {
            await work();
        } catch (error) {
            analysisError.value = error ? String(error) : "Unknown error";
        }
    };

    let analysis: Promise<void> | undefined;
    /** Starts nothing when the study is already there or under way. */
    const analyse = async () => {
        if (config.value && !isAnalysing.value && !study.value) {
            analysis = keepError(() =>
                processStudy(samples.value.map(sample => sample.rawPeptides), config.value!, filter.value));
        }
        await analysis;
    };

    /** Whether the last comparison is without pathways, because they could not be loaded. */
    const lacksPathways = ref(false);
    const loadPathways = async (): Promise<EnzymePathways | undefined> => {
        try {
            await pathwayStore.fetchMappings();
            lacksPathways.value = false;
            // A worker cannot receive the proxies of Vue
            return enzymePathways(toRaw(pathwayStore.ecMapping!), toRaw(pathwayStore.pathwayMapping!));
        } catch (error) {
            console.warn("The pathways could not be loaded", error);
            lacksPathways.value = true;
        }
    };

    /** Compares the chosen groups, after the analysis of the study. Groups with too few samples get no comparison. */
    const compare = async () => {
        if (!study.value) {
            await analyse();
        }
        if (study.value && canTest.value) {
            await keepError(() => processComparison(places.value[0], places.value[1], loadPathways));
        }
    };

    /** Lets repeated peptides count in all samples, and counts them again for the pages of one sample. */
    const keepDuplicates = async () => {
        const changed = samples.value.filter(sample => sample.config.filter);
        changed.forEach(sample => sample.updateConfig({ ...sample.config, filter: false }));
        await Promise.all(changed.map(sample => sample.importStore()));
    };

    // The peptides of a sample never change. Synchronous, so that a new analysis can start right after a change
    watch([
        () => samples.value.map(sample => sample.id).join(),
        () => config.value?.filter,
        () => config.value?.equate,
        () => config.value?.tryptic ?? false,
        () => config.value?.useCrap,
        filterContent
    ], () => {
        clear();
        analysisError.value = "";
    }, { flush: "sync" });

    watch([firstSamples, secondSamples].map(group => () => group.value.map(({ id }) => id).join()), () => {
        clearComparison();
        analysisError.value = "";
    }, { flush: "sync" });

    return {
        samples,
        config,
        settingsDiffer,
        groups,
        firstGroup,
        secondGroup,
        firstSamples,
        secondSamples,
        leftOut,
        samplesWithoutMatch,
        canCompare,
        canTest,
        study,
        comparison,
        lacksPathways,
        places,
        parts,
        progress,
        status,
        isReady,
        analysisError,

        choose,
        analyse,
        compare,
        keepDuplicates
    };
});

export type StudyStore = ReturnType<typeof useStudyStore>;

export default useStudyStore;
