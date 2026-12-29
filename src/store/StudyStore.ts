import * as d3 from "d3";
import { defineStore } from "pinia";
import { computed, ref, shallowRef, toRaw, watch } from "vue";
import { apiFilter } from "@/composables/communication/unipept/apiFilter";
import useStudyProcessor from "@/composables/processing/study/useStudyProcessor";
import { MIN_TESTED_SAMPLES } from "@/logic/processors/comparison/GroupComparison";
import { inTime } from "@/logic/communicators/Patience";
import { enzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { combineSamples } from "@/logic/processors/study/CombinedSamples";
import { studyParts } from "@/logic/processors/study/StudyParts";
import { plural } from "@/logic/utils/Formatting";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useCustomFilterStore from "@/store/CustomFilterStore";
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";

/** A sample that takes part in the comparison, or several that count as one. */
export interface ComparedSample {
    /** The id of the first one. */
    id: string;
    name: string;
    /** The ids of all samples that it is made of. */
    members: string[];
}

/**
 * The analysis of all samples of the open project together, and the comparison of the two chosen groups. Both are
 * forgotten as soon as the samples or the settings of the study change, and the comparison also when the choice does.
 */
const useStudyStore = defineStore("studyStore", () => {
    const project = useProjectAnalysisStore();
    const customFilterStore = useCustomFilterStore();
    const pathwayStore = usePathwayPilotMappingStore();

    const {
        study: analysed, comparison, progress, isAnalysing, isComparing,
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
    /** The groups to compare: the first two of the project, unless the user chose others and both are still there. */
    const comparedGroups = computed(() => {
        const chosen = [firstChoice.value, secondChoice.value].map(choice => groups.value.find(({ id }) => id === choice));
        return chosen.every(Boolean) ? chosen : groups.value.slice(0, 2);
    });
    const firstGroup = computed(() => comparedGroups.value[0]);
    const secondGroup = computed(() => comparedGroups.value[1]);

    const choose = (first: string, second: string) => {
        firstChoice.value = first;
        secondChoice.value = second;
    };

    /** The ids of the samples that do not take part in the comparison. */
    const leftOut = ref<string[]>([]);
    /**
     * For every sample that is one of several measurements of a person or culture, the number of that person or culture
     * in its group.
     */
    const sources = ref<Record<string, number>>({});
    // Not synchronous, because a sample that moves to another group is gone for a moment
    watch(() => samples.value.map(({ id }) => id), ids => {
        leftOut.value = leftOut.value.filter(id => ids.includes(id));
        sources.value = Object.fromEntries(Object.entries(sources.value).filter(([id]) => ids.includes(id)));
    });
    /** The samples of a group that take part. Those of the same person or culture are one sample. */
    const takingPart = (group?: GroupAnalysisStore): ComparedSample[] => d3.groups(
        group?.analyses.filter(({ id }) => !leftOut.value.includes(id)) ?? [], ({ id }) => sources.value[id] ?? id
    ).map(([, [{ id, name }, ...others]]) => ({
        id,
        name: others.length > 0 ? `${name} + ${plural(others.length, "other", "others")}` : name,
        members: [id, ...others.map(other => other.id)]
    }));
    const firstSamples = computed(() => takingPart(firstGroup.value));
    const secondSamples = computed(() => takingPart(secondGroup.value));

    const placeOf = (sample: string) => samples.value.findIndex(({ id }) => id === sample);
    /** What the analysis found, with the samples of the same person or culture added up. */
    const study = computed(() => {
        const sets = [...firstSamples.value, ...secondSamples.value]
            .filter(({ members }) => members.length > 1)
            .map(({ members }) => members.map(placeOf));
        return analysed.value && sets.length > 0 ? combineSamples(analysed.value, sets) : analysed.value;
    });

    /** The samples that take part, but have no peptide with a match. They are known after the analysis. */
    const samplesWithoutMatch = computed(() => {
        const peptides = study.value?.peptides;
        return peptides ? [...firstSamples.value, ...secondSamples.value].filter(sample => {
            const place = placeOf(sample.id);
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
    const places = computed(() =>
        [firstSamples, secondSamples].map(group => group.value.map(({ id }) => placeOf(id))));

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
        && comparison.value !== undefined);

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
    /** The pathways of every enzyme, as soon as they are loaded. */
    const pathways = shallowRef<EnzymePathways>();
    const loadPathways = async (): Promise<EnzymePathways | undefined> => {
        try {
            await inTime(() => pathwayStore.fetchMappings());
            lacksPathways.value = false;
            // A worker cannot receive the proxies of Vue
            pathways.value = enzymePathways(toRaw(pathwayStore.ecMapping!), toRaw(pathwayStore.pathwayMapping!));
        } catch (error) {
            console.warn("The pathways could not be loaded", error);
            lacksPathways.value = true;
        }
        return pathways.value;
    };

    /** Compares the chosen groups, after the analysis of the study. Nothing is tested when they have too few samples. */
    const compare = async () => {
        if (!study.value) {
            await analyse();
        }
        if (study.value && canCompare.value) {
            await keepError(() => processComparison(study.value!, places.value[0], places.value[1], loadPathways));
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

    watch([firstSamples, secondSamples].map(group => () => group.value.map(({ members }) => members.join("+")).join()), () => {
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
        sources,
        samplesWithoutMatch,
        canCompare,
        canTest,
        study,
        comparison,
        lacksPathways,
        pathways,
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
