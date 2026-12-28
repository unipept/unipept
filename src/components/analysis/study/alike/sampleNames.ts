import type { StudyStore } from "@/store/StudyStore";

/** The names of all compared samples with their group, because samples of both groups can have the same name. */
export const sampleNames = ({ firstGroup, secondGroup, firstSamples, secondSamples }: StudyStore): string[] => [
    ...firstSamples.map(({ name }) => `${name} (${firstGroup!.name})`),
    ...secondSamples.map(({ name }) => `${name} (${secondGroup!.name})`)
];
