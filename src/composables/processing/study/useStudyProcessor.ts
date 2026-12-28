import { markRaw, shallowRef, toRaw } from "vue";
import { apiFilter } from "@/composables/communication/unipept/apiFilter";
import useAsync from "@/composables/useAsync";
import useAsyncWebWorker from "@/composables/useAsyncWebWorker";
import StudyAnalysisWorker from "@/composables/workers/studyAnalysis.worker.ts?worker&inline";
import StudyComparisonWorker from "@/composables/workers/studyComparison.worker.ts?worker&inline";
import { DEFAULT_API_BASE_URL } from "@/logic/Constants";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { Study, StudyInput, StudyProgress } from "@/logic/processors/study/StudyAnalysis";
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
    /** How far the last analysis is, as soon as that is known. */
    const progress = shallowRef<StudyProgress>();

    const { post: postAnalysis, stop: stopAnalysis } = useAsyncWebWorker<StudyInput, Study, StudyProgress>(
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
        progress.value = undefined;
        study.value = undefined;
        clearComparison();
    };

    const analyse = async (
        samples: StudyInput["samples"],
        { filter: filterDuplicates, equate, tryptic = false, useCrap }: Omit<AnalysisConfig, "database">,
        filter?: Filter
    ) => {
        stopAnalysis();
        progress.value = undefined;
        await performLastAnalysis(
            () => postAnalysis({
                samples,
                filterDuplicates,
                equate,
                tryptic,
                useCrap,
                filter: apiFilter(toRaw(filter)),
                baseUrl
            }, value => {
                progress.value = value;
            }),
            result => {
                study.value = markRaw(result);
                clearComparison();
            }
        );
    };

    /**
     * Give the places of the samples of each group in the study.
     *
     * @param analysed the study, in which samples can be combined
     * @param loadPathways gives nothing when there are no pathways to compare
     */
    const compare = async (
        analysed: Study,
        first: number[],
        second: number[],
        loadPathways: () => Promise<EnzymePathways | undefined> = async () => undefined
    ) => {
        await performLastComparison(
            async () => postComparison({ study: analysed, first, second, pathways: await loadPathways() }),
            result => {
                comparison.value = markRaw(result);
            }
        );
    };

    return {
        study,
        comparison,
        progress,
        isAnalysing,
        isComparing,

        analyse,
        compare,
        clear,
        clearComparison
    };
}
