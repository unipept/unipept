import { computed } from "vue";
import { studyFunctions } from "@/logic/processors/study/FunctionShares";
import { microbePeptides } from "@/logic/processors/study/MicrobePeptides";
import useStudyStore from "@/store/StudyStore";

/** Every function of the microbes in the compared samples, as soon as the report is made. */
export default function useStudyFunctions() {
    const store = useStudyStore();
    return computed(() => {
        const { study, comparison, pathways, places: [first, second] } = store;
        return study && comparison && studyFunctions({
            peptides: microbePeptides(study, pathways ?? new Map()), changes: comparison.annotations, first, second
        });
    });
}
