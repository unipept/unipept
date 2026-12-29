import { ref, watch } from "vue";
import type { FunctionDefinition } from "@/logic/processors/study/FunctionNames";
import useOntologyStore from "@/store/OntologyStore";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";

/** Looks up the names of enzymes, GO terms and InterPro entries. The names of the pathways are already there. */
export default function useFunctionNames(annotations: () => string[]) {
    const ontology = useOntologyStore();
    const pathways = usePathwayPilotMappingStore();
    const isLoading = ref(false);

    const ONTOLOGIES = {
        "EC:": { update: ontology.updateEcOntology, definitionOf: ontology.getEcDefinition },
        "GO:": { update: ontology.updateGoOntology, definitionOf: ontology.getGoDefinition },
        "IPR:": { update: ontology.updateIprOntology, definitionOf: ontology.getIprDefinition }
    };
    const PATHWAY_PREFIX = "KEGG:";

    watch(annotations, async (codes, _, onCleanup) => {
        let isLast = true;
        onCleanup(() => isLast = false);
        isLoading.value = true;
        const results = await Promise.allSettled(Object.entries(ONTOLOGIES).map(([prefix, { update }]) =>
            update(codes.filter(code => code.startsWith(prefix)))));
        results.filter(result => result.status === "rejected").forEach(({ reason }) =>
            console.warn("The names of the functions could not be looked up", reason));
        if (isLast) {
            isLoading.value = false;
        }
    }, { immediate: true });

    // The ontology itself is not reactive, so this also depends on the end of the lookup
    const definitionOf = (annotation: string): FunctionDefinition | undefined => {
        if (isLoading.value) {
            return undefined;
        }
        if (annotation.startsWith(PATHWAY_PREFIX)) {
            return pathways.pathwayMapping?.get(annotation.slice(PATHWAY_PREFIX.length));
        }
        return Object.entries(ONTOLOGIES).find(([prefix]) => annotation.startsWith(prefix))?.[1].definitionOf(annotation);
    };

    return { isLoading, definitionOf };
}
