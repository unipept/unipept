import * as d3 from "d3";
import { computed } from "vue";
import type { ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import type { MicrobeKind } from "@/components/analysis/study/who/ShownTaxon";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import { functionName } from "@/logic/processors/study/FunctionNames";
import { mainMakers } from "@/logic/processors/study/PathwayMakers";
import { changeSize, changesFirst } from "@/logic/processors/study/StudyParts";
import { TAXON_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import useStudyStore from "@/store/StudyStore";

/** The pathways of all microbes together, with their names and with who makes them. */
export default function useStudyMakers() {
    const study = useStudyStore();

    const shares = computed(() => study.comparison?.makers?.pathways ?? []);
    const reasons = computed(() => study.comparison?.pathways.reasons ?? []);

    const functions = useFunctionNames(() => shares.value.map(({ key }) => key));
    const nameOf = (pathway: string) => functionName(pathway, functions.definitionOf(pathway)?.name);

    /** The clear changes first, and then the largest ones. */
    const pathways = computed((): ShownPathway[] => {
        const perRank = TAXON_RANKS.map(rank => [rank, d3.rollup(
            study.comparison?.makers?.perRank[rank] ?? [],
            own => new Map(own.map(maker => [maker.microbe, maker])),
            ({ pathway }) => pathway
        )] as const);
        return changesFirst(shares.value.map(pathway => ({
            ...pathway,
            name: nameOf(pathway.key),
            otherNames: [],
            makers: Object.fromEntries(perRank.map(([rank, perPathway]) =>
                [rank, perPathway.get(pathway.key) ?? new Map()])) as ShownPathway["makers"]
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
