import { computed } from "vue";
import { shortNames } from "@/logic/utils/ShortNames";
import useStudyStore from "@/store/StudyStore";

/** With more samples than this, the figures are compact so that they still fit on the screen. */
export const MANY_SAMPLES = 12;

/**
 * The samples of both groups, those of the first group first. In a figure they have a short name. That of combined samples
 * also ends with the number of others.
 */
export default function useComparedSamples() {
    const study = useStudyStore();
    return computed(() => {
        const samples = [...study.firstSamples, ...study.secondSamples];
        const nameOf = new Map(study.samples.map(({ id, name }) => [id, name]));
        const own = samples.map(({ id }) => nameOf.get(id)!);
        const short = shortNames(own);
        return samples.map(({ id, name }, i) =>
            ({ id, name, shortName: short[i] + name.slice(own[i].length), second: i >= study.firstSamples.length }));
    });
}
