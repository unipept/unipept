// Data and stand-ins for the specs of the cards of the single peptide report. A spec that uses this file mocks
// lru-cache-idb, as the ontology store needs it: vi.mock("lru-cache-idb", () => import(".../lruCacheIdbMock")).
import { createPinia, type Pinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import useOntologyStore from "@/store/OntologyStore";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import useReportAnnotations from "@/composables/useReportAnnotations";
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

// The annotations of one kind of an analysis, as the report gives them to a card. The ontology store must be there.
export const annotationOf = (assay: PeptideAnalysisStore, slug: "go-terms" | "ec-numbers" | "interpro") =>
    useReportAnnotations(assay).annotations.value.find(annotation => annotation.slug === slug)!;

// The resets of the stand-ins of the charts, by the name of the chart
export const resets: string[] = [];

// A stand-in for a chart, which needs the size of its box to draw
export const chartStub = (name: string) => defineComponent({
    name,
    props: { ncbiRoot: Object, unit: Array, branchColors: Array },
    setup(_, { expose }) {
        const image = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        image.id = name;
        expose({ image, reset: () => resets.push(name) });
        return () => h("div", { class: "chart" }, name);
    }
});
