import * as d3 from "d3";
import { computed, ref, watch } from "vue";
import type { ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import { shownEnzyme, stepsInOrder } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import useStudyMakers from "@/composables/study/useStudyMakers";
import useAsync from "@/composables/useAsync";
import { enzymesWithoutPlace, pathwayGraph } from "@/logic/processors/pathway/PathwayGraph";
import type { PathwayGraph } from "@/logic/processors/pathway/PathwayGraph";
import { pathwayKeywords } from "@/logic/processors/pathway/PathwayKeywords";
import { seenSteps } from "@/logic/processors/pathway/StepChoice";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import useStudyStore from "@/store/StudyStore";

/**
 * The steps of one pathway, with how much there is of every enzyme.
 *
 * @param choice the key of the pathway. Without it, this is the one with the most to see: it changes clearly, its steps
 * follow each other, and most of them change
 */
export default function useStudySteps(choice: () => string | undefined = () => undefined) {
    const study = useStudyStore();
    const mapping = usePathwayPilotMappingStore();
    const { pathways, kind } = useStudyMakers();

    const enzymes = computed(() => new Map((study.comparison?.enzymes ?? [])
        .map(shownEnzyme)
        .map(enzyme => [enzyme.number, enzyme])));

    /** For the key of every pathway its enzymes that are seen, with or without a place on the map. */
    const perPathway = computed(() => d3.group(
        [...enzymes.value.values()].flatMap(enzyme =>
            (mapping.ecMapping?.get(enzyme.number)?.pathways ?? []).map(({ id }) => ({ key: `KEGG:${id}`, enzyme }))),
        ({ key }) => key
    ));
    const enzymesOf = (pathway: ShownPathway): ShownEnzyme[] =>
        (perPathway.value.get(pathway.key) ?? []).map(({ enzyme }) => enzyme);

    /** What a pathway can be found by, next to its name. Its enzymes are those that are seen. */
    const keywordsOf = (pathway: ShownPathway) =>
        pathwayKeywords(pathway.key.replace("KEGG:", ""), enzymesOf(pathway).map(({ number }) => number), mapping);

    const isMetabolism = ({ key }: ShownPathway) =>
        mapping.pathwayMapping?.get(key.replace("KEGG:", ""))?.category === "Metabolism";
    const pathway = computed((): ShownPathway | undefined =>
        pathways.value.find(({ key }) => key === choice()) ?? d3.sort(
            pathways.value, ({ change }) => !change?.isClear, own => !isMetabolism(own), own => -countClear(enzymesOf(own))
        )[0]);

    const graph = ref<PathwayGraph>();
    const hasFailed = ref(false);
    const { performIfLast } = useAsync<PathwayGraph>();
    const load = async () => {
        graph.value = undefined;
        hasFailed.value = false;
        if (!pathway.value) {
            return;
        }
        const id = pathway.value.key.replace("KEGG:", "");
        try {
            await performIfLast(async () => pathwayGraph(await mapping.getSteps(id)), result => graph.value = result);
        } catch (error) {
            console.warn("The steps of the pathway could not be loaded", error);
            hasFailed.value = true;
        }
    };
    watch(() => pathway.value?.key, load, { immediate: true });

    /** The enzymes with a place on the map. */
    const steps = computed((): ShownEnzyme[] => {
        const boxes = graph.value ? seenSteps(graph.value, enzymes.value) : [];
        return [...new Set(boxes.map(({ enzyme }) => enzymes.value.get(enzyme!)!))];
    });
    /** The enzymes without a place, and whether the others are enough for a drawing. */
    const places = computed(() => {
        if (!graph.value || !pathway.value) {
            return { missing: [], isEnough: true };
        }
        const { missing, isEnough } = enzymesWithoutPlace(
            graph.value, new Map(enzymesOf(pathway.value).map(({ number, amount }) => [number, amount]))
        );
        return { missing: missing.map(number => enzymes.value.get(number)!), isEnough };
    });
    /** All enzymes of the pathway, those that change clearly first. */
    const seen = computed(() => stepsInOrder([...steps.value, ...places.value.missing]));
    const clearCount = computed(() => countClear(seen.value));

    /** For example "5 of its 21 steps change clearly." */
    const stepsText = computed(() => {
        if (seen.value.length === 1) {
            return `Its only step ${clearCount.value ? "changes" : "does not change"} clearly.`;
        }
        return `${clearCount.value || "None"} of its ${seen.value.length} steps ${clearCount.value < 2 ? "changes" : "change"} clearly.`;
    });
    /**
     * The amount of a whole pathway has less chance in it than that of one step, so a pathway can change clearly when
     * none of its steps does. This says so, when it is the case.
     */
    const togetherText = computed(() => pathway.value?.change?.isClear && clearCount.value === 0
        ? "No step changes clearly on its own, but together they do."
        : undefined);

    /** The enzyme with the largest part of a clear change of the pathway. */
    const mainStep = computed((): ShownEnzyme | undefined => {
        const change = pathway.value?.change;
        if (!change?.isClear) {
            return undefined;
        }
        const partOf = ({ averages: [first, second] }: ShownEnzyme) => Math.sign(change.change) * (second - first);
        const largest = d3.greatest(seen.value, partOf);
        return largest && partOf(largest) > 0 ? largest : undefined;
    });

    return {
        pathways, keywordsOf, kind, pathway, enzymes, graph, hasFailed, load, steps, places, seen, clearCount, stepsText, togetherText,
        mainStep
    };
}

const countClear = (enzymes: ShownEnzyme[]) => enzymes.filter(({ isClear }) => isClear).length;
