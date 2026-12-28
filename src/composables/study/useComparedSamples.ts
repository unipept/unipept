import { computed } from "vue";
import { shortNames } from "@/logic/utils/ShortNames";
import useStudyStore from "@/store/StudyStore";

/** The samples of both groups, those of the first group first. In a figure they have a short name. */
export default function useComparedSamples() {
    const study = useStudyStore();
    return computed(() => {
        const samples = [...study.firstSamples, ...study.secondSamples];
        const short = shortNames(samples.map(({ name }) => name));
        return samples.map(({ id, name }, i) =>
            ({ id, name, shortName: short[i], second: i >= study.firstSamples.length }));
    });
}
