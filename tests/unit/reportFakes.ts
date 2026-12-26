// Data for the specs of the single peptide report. A spec that uses this file mocks
// lru-cache-idb, as the ontology store needs it: vi.mock("lru-cache-idb", () => import(".../lruCacheIdbMock")).
import { createPinia, type Pinia, setActivePinia } from "pinia";
import useOntologyStore from "@/store/OntologyStore";
import type { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";

// A Pinia whose ontology store knows the given taxa and functional definitions
export function ontologyWith({
    taxa = [] as NcbiTaxon[],
    functions = [] as FunctionalDefinition<FunctionalNamespace>[],
} = {}): Pinia {
    const pinia = createPinia();
    setActivePinia(pinia);
    const ontology = useOntologyStore();
    taxa.forEach(taxon => ontology.ncbiOntology.set(taxon.id, taxon));
    for (const definition of functions) {
        const map = definition.code.startsWith("GO:") ? ontology.goOntology
            : definition.code.startsWith("EC:") ? ontology.ecOntology : ontology.iprOntology;
        (map as Map<string, unknown>).set(definition.code, definition);
    }
    return pinia;
}
