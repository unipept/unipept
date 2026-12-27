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

    const { post: postAnalysis } = useAsyncWebWorker<StudyInput, Study>(() => new StudyAnalysisWorker());
    const { post: postComparison } = useAsyncWebWorker<StudyComparisonInput, StudyComparison>(
        () => new StudyComparisonWorker()
    );
    const { performIfLast: performLastAnalysis } = useAsync<Study>();
    const { performIfLast: performLastComparison } = useAsync<StudyComparison>();

    const analyse = async (
        samples: StudyInput["samples"],
        { equate, tryptic = false, useCrap }: Omit<AnalysisConfig, "filter" | "database">,
        filter?: Filter
    ) => {
        await performLastAnalysis(
            () => postAnalysis({
                // A ShareableMap would arrive empty in the worker
                samples: samples.map(sample => new Map(sample)),
                equate,
                tryptic,
                useCrap,
                filter: apiFilter(toRaw(filter)),
                baseUrl
            }),
            result => {
                study.value = markRaw(result);
                comparison.value = undefined;
            }
        );
    };

    /** Needs an analysed study. Give the places of the samples of each group in the list of samples. */
    const compare = async (first: number[], second: number[]) => {
        const compared = study.value!;
        await performLastComparison(
            () => postComparison({ study: compared, first, second }),
            result => {
                if (study.value === compared) {
                    comparison.value = markRaw(result);
                }
            }
        );
    };

    return {
        study,
        comparison,

        analyse,
        compare
    };
}
