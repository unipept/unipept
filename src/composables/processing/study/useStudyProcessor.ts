import { markRaw, shallowRef, toRaw } from "vue";
import { apiFilter } from "@/composables/communication/unipept/apiFilter";
import useAsync from "@/composables/useAsync";
import useAsyncWebWorker from "@/composables/useAsyncWebWorker";
import StudyAnalysisWorker from "@/composables/workers/studyAnalysis.worker.ts?worker&inline";
import StudyComparisonWorker from "@/composables/workers/studyComparison.worker.ts?worker&inline";
import { DEFAULT_API_BASE_URL } from "@/logic/Constants";
import type { Study, StudyInput } from "@/logic/processors/study/StudyAnalysis";
import type { StudyComparison, StudyComparisonInput } from "@/logic/processors/study/StudyComparison";
import type { AnalysisConfig } from "@/store/AnalysisConfig";
import type { Filter } from "@/store/CustomFilterStore";

/**
 * Analyses all samples of a study together, and compares two groups of them. The comparison always belongs to the study
 * that is there.
 */
export default function useStudyProcessor(baseUrl = DEFAULT_API_BASE_URL) {
    const study = shallowRef<Study>();
    const comparison = shallowRef<StudyComparison>();

    const { post: postAnalysis, stop: stopAnalysis } = useAsyncWebWorker<StudyInput, Study>(
        () => new StudyAnalysisWorker()
    );
    const { post: postComparison } = useAsyncWebWorker<StudyComparisonInput, StudyComparison>(
        () => new StudyComparisonWorker()
    );
    const {
        isExecuting: isAnalysing, performIfLast: performLastAnalysis, forget: forgetAnalysis
    } = useAsync<Study>();
    const {
        isExecuting: isComparing, performIfLast: performLastComparison, forget: forgetComparison
    } = useAsync<StudyComparison>();

    /** Forgets the comparison, also the one that is still under way. */
    const clearComparison = () => {
        forgetComparison();
        comparison.value = undefined;
    };

    /** Forgets the study and its comparison, and stops the analysis that is still under way. */
    const clear = () => {
        forgetAnalysis();
        stopAnalysis();
        study.value = undefined;
        clearComparison();
    };

    const analyse = async (
        samples: StudyInput["samples"],
        { filter: filterDuplicates, equate, tryptic = false, useCrap }: Omit<AnalysisConfig, "database">,
        filter?: Filter
    ) => {
        stopAnalysis();
        await performLastAnalysis(
            () => postAnalysis({
                samples,
                filterDuplicates,
                equate,
                tryptic,
                useCrap,
                filter: apiFilter(toRaw(filter)),
                baseUrl
            }),
            result => {
                study.value = markRaw(result);
                clearComparison();
            }
        );
    };

    /** Needs an analysed study. Give the places of the samples of each group in the list of samples. */
    const compare = async (first: number[], second: number[]) => {
        await performLastComparison(
            () => postComparison({ study: study.value!, first, second }),
            result => {
                comparison.value = markRaw(result);
            }
        );
    };

    return {
        study,
        comparison,
        isAnalysing,
        isComparing,

        analyse,
        compare,
        clear,
        clearComparison
    };
}
