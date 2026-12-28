import type { StudyStore } from "@/store/StudyStore";

/** The part of the store that has the names of the groups and of their samples. */
export type ComparedGroups = Pick<StudyStore, "firstGroup" | "secondGroup" | "firstSamples" | "secondSamples">;

/** The names of all compared samples with their group, because samples of both groups can have the same name. */
export const sampleNames = ({ firstGroup, secondGroup, firstSamples, secondSamples }: ComparedGroups): string[] => [
    ...firstSamples.map(({ name }) => `${name} (${firstGroup!.name})`),
    ...secondSamples.map(({ name }) => `${name} (${secondGroup!.name})`)
];
