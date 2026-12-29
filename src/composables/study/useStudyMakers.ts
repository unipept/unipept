import * as d3 from "d3";
import { computed } from "vue";
import type { MicrobeKind, ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import { functionName } from "@/logic/processors/study/FunctionNames";
import { mainMakers } from "@/logic/processors/study/PathwayMakers";
import { changeSize, changesFirst } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** The pathways of all microbes together, with their names and with who makes them. */
export default function useStudyMakers() {
    const study = useStudyStore();

    const makers = computed(() => study.comparison?.makers ?? { pathways: [], species: [], families: [] });
    const reasons = computed(() => study.comparison?.pathways.reasons ?? []);

    const functions = useFunctionNames(() => makers.value.pathways.map(({ key }) => key));
    const nameOf = (pathway: string) => functionName(pathway, functions.definitionOf(pathway)?.name);

    /** The clear changes first, and then the largest ones. */
    const pathways = computed((): ShownPathway[] => {
        const [species, families] = [makers.value.species, makers.value.families].map(all =>
            d3.rollup(all, own => new Map(own.map(maker => [maker.microbe, maker])), ({ pathway }) => pathway));
        return changesFirst(makers.value.pathways.map(pathway => ({
            ...pathway,
            name: nameOf(pathway.key),
            otherNames: [],
            makers: { species: species.get(pathway.key) ?? new Map(), family: families.get(pathway.key) ?? new Map() }
        })));
    });
    /** The pathways that change clearly, the largest change first. */
    const clear = computed((): ShownPathway[] => {
        const perKey = new Map(pathways.value.map(pathway => [pathway.key, pathway]));
        return d3.sort(reasons.value, reason => -changeSize(reason))
            .map(({ key, samePeptides }) => ({ ...perKey.get(key)!, otherNames: samePeptides.map(nameOf) }));
    });

    /** The same for the whole report: families when no species is known at all. */
    const kind = computed((): MicrobeKind => study.parts && study.parts.species.length > 0 ? "species" : "family");
    /** Who is behind most of the clear changes. */
    const main = computed(() => mainMakers(reasons.value));

    return { pathways, clear, kind, main };
}
