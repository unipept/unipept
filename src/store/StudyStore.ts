import { defineStore } from "pinia";
import { computed, ref, toRaw, watch } from "vue";
import { apiFilter } from "@/composables/communication/unipept/apiFilter";
import useStudyProcessor from "@/composables/processing/study/useStudyProcessor";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useCustomFilterStore from "@/store/CustomFilterStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";

/**
 * The analysis of all samples of the open project together, and the comparison of two groups of these samples. Both are
 * forgotten as soon as the samples or the settings of the study change.
 */
const useStudyStore = defineStore("studyStore", () => {
    const project = useProjectAnalysisStore();
    const customFilterStore = useCustomFilterStore();

    const {
        study, comparison, isAnalysing, analyse: processStudy, compare: processComparison, clear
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

    const status = computed(() => {
        if (isAnalysing.value) {
            return AnalysisStatus.Running;
        }
        if (study.value) {
            return AnalysisStatus.Finished;
        }
        return analysisError.value ? AnalysisStatus.Failed : AnalysisStatus.Pending;
    });

    /** Does nothing when the study is already there or under way. */
    const analyse = async () => {
        if (!config.value || isAnalysing.value || study.value) {
            return;
        }
        analysisError.value = "";
        try {
            await processStudy(samples.value.map(sample => sample.rawPeptides), config.value, filter.value);
        } catch (error) {
            analysisError.value = error ? String(error) : "Unknown error";
        }
    };

    /** Compares two groups of samples, given by their ids. Needs an analysed study. */
    const compare = (first: string[], second: string[]) => {
        const ids = samples.value.map(sample => sample.id);
        return processComparison(first.map(id => ids.indexOf(id)), second.map(id => ids.indexOf(id)));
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

    return {
        samples,
        settingsDiffer,
        study,
        comparison,
        status,
        analysisError,

        analyse,
        compare
    };
});

export type StudyStore = ReturnType<typeof useStudyStore>;

export default useStudyStore;
