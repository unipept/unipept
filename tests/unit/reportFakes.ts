// Data and plugins for the specs of the cards of the single peptide report. A spec that uses ontologyWith mocks
// lru-cache-idb, as the ontology store needs it: vi.mock("lru-cache-idb", () => import(".../lruCacheIdbMock")).
import { createPinia, type Pinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import useOntologyStore from "@/store/OntologyStore";
import type { Annotation, TermRow } from "@/composables/useReportAnnotations";
import type { NcbiTaxon } from "@/logic/ontology/taxonomic/Ncbi";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";

// A row of a functional table of the report
export const termRow = (id: string, name: string, namespace: string, count: number, detail?: string): TermRow => ({
    id,
    code: id.replace(":IPR", ":"),
    name,
    namespace,
    count,
    detail,
    url: `https://example.org/${id}`,
});

// An annotation of the report with its rows, of four matched proteins
export const annotation = (slug: string, title: string, term: [string, string], rows: TermRow[], annotated = 3): Annotation => ({
    slug,
    title,
    column: slug,
    file: slug,
    term,
    annotated,
    line: annotated === 0 ? `No matched protein has ${title}` : `${annotated} of the 4 matched proteins have ${title}`,
    rows,
});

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

// A router on the given path, ready for a server render
export async function routerAt(path: string): Promise<Router> {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:path(.*)*", component: { render: () => null } }] });
    await router.push(path);
    await router.isReady();
    return router;
}
