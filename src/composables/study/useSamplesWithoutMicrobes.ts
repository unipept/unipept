import { computed } from "vue";
import useStudyStore from "@/store/StudyStore";

/** The names of the compared samples of which no peptide comes from a microbe. With one of them, no microbe is tested. */
export default function useSamplesWithoutMicrobes() {
    const study = useStudyStore();
    return computed(() => {
        const { first = [], second = [] } = study.parts?.microbes ?? {};
        return [...study.firstSamples, ...study.secondSamples]
            .filter((_, i) => [...first, ...second][i] === 0)
            .map(({ name }) => name);
    });
}
