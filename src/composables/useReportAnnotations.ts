import { computed } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import useOntologyStore from "@/store/OntologyStore";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useCsvDownload, { type TableFormat, tableFileName } from "@/composables/useCsvDownload";
import type { RankedTerm } from "@/components/analysis/single/RankedTermList.vue";
import type CountTable from "@/logic/processors/CountTable";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import {
    type AnnotationKind,
    annotationCode,
    annotationSummary,
    annotationUrl,
    interproCategoryName,
    matchesFilter
} from "@/logic/utils/SinglePeptideReport";

/** A term of a functional table, with its code as in the data and its namespace. */
export interface TermRow extends RankedTerm {
    id: string;
    namespace: string;
}

export interface Annotation {
    slug: string;
    title: string;
    /** The name of the code column and of the file of the CSV export. */
    column: string;
    file: string;
    /** The singular and the plural of one term. */
    term: [string, string];
    /** The number of matched proteins with at least one annotation of this kind, also as a line. */
    annotated: number;
    line: string;
    rows: TermRow[];
}

export const GO_NAMESPACES = [
    { namespace: GoNamespace.BiologicalProcess, title: "Biological process" },
    { namespace: GoNamespace.CellularComponent, title: "Cellular component" },
    { namespace: GoNamespace.MolecularFunction, title: "Molecular function" }
];

/** The rows of a table whose code or name contains the filter. */
export const filterRows = (rows: TermRow[], filter: string, withNamespace = false) =>
    rows.filter(row => matchesFilter([row.id, row.code, row.name, ...(withNamespace ? [row.namespace] : [])], filter));

/** Exports the rows of a table of a peptide as they are on screen, in a format. */
export function useTermTableDownload() {
    const { download } = useCsvDownload();

    const downloadTable = (peptide: string, annotation: Annotation, rows: TermRow[], format: TableFormat) => {
        const lines = rows.map(row => [row.count.toString(), row.id, row.name]);
        return download(
            [["proteins", annotation.column, "name"], ...lines],
            tableFileName(`unipept_${peptide}_${annotation.file}_table`, format),
            format.separator
        );
    };

    return { downloadTable };
}

/**
 * The GO terms, EC numbers and InterPro entries of an analysed peptide, each with its counts and its line, and the
 * line of all annotations.
 */
export default function useReportAnnotations(assay: PeptideAnalysisStore) {
    const { getGoDefinition, getEcDefinition, getIprDefinition } = useOntologyStore();

    const peptideData = computed(() => assay.peptideToData?.get(assay.peptide));
    const cutoffUsed = computed(() => peptideData.value?.cutoffUsed ?? false);

    /**
     * The terms of a functional table, with the number of matched proteins that have the term. The API gives that
     * number per term in the functional data of the peptide. The ontology store is not reactive, and has all
     * definitions only when the analysis is done, so there are no rows before.
     *
     * @param kind The kind of annotation, for the link to the page of a term.
     * @param detail The small text after the code of a term.
     */
    const termRows = (
        table: CountTable<string> | undefined,
        proteinCounts: Record<string, number> | undefined,
        definition: (code: string) => FunctionalDefinition<FunctionalNamespace> | undefined,
        kind: AnnotationKind,
        detail?: (namespace: string) => string
    ): TermRow[] => assay.status !== AnalysisStatus.Finished ? [] : [...(table?.counts.keys() ?? [])]
        .map(id => {
            const namespace = definition(id)?.namespace ?? "Unknown";
            return {
                id,
                code: annotationCode(id),
                name: definition(id)?.name ?? "Unknown",
                namespace,
                detail: detail?.(namespace),
                count: proteinCounts?.[id] ?? 0,
                url: annotationUrl(kind, id)
            };
        })
        .sort((a, b) => b.count - a.count);

    const summaryLine = (annotated: number | undefined, item: string) =>
        annotationSummary(annotated ?? 0, assay.proteins.length, item, cutoffUsed.value);

    /** The GO terms in the order of the namespaces, each namespace sorted. */
    const goRows = computed(() => {
        const rows = termRows(assay.goTable, peptideData.value?.go, getGoDefinition, "go");
        return GO_NAMESPACES.flatMap(namespace => rows.filter(row => row.namespace === namespace.namespace));
    });

    const annotations = computed<Annotation[]>(() => [
        {
            slug: "go-terms",
            title: "GO terms",
            column: "go term",
            file: "go",
            term: ["term", "terms"],
            annotated: peptideData.value?.faCounts.go ?? 0,
            line: summaryLine(peptideData.value?.faCounts.go, "a GO term"),
            rows: goRows.value
        },
        {
            slug: "ec-numbers",
            title: "EC numbers",
            column: "ec number",
            file: "ec",
            term: ["number", "numbers"],
            annotated: peptideData.value?.faCounts.ec ?? 0,
            line: summaryLine(peptideData.value?.faCounts.ec, "an EC number"),
            rows: termRows(assay.ecTable, peptideData.value?.ec, getEcDefinition, "ec")
        },
        {
            slug: "interpro",
            title: "InterPro",
            column: "ipr entry",
            file: "ipr",
            term: ["entry", "entries"],
            annotated: peptideData.value?.faCounts.ipr ?? 0,
            line: summaryLine(peptideData.value?.faCounts.ipr, "an InterPro entry"),
            rows: termRows(assay.iprTable, peptideData.value?.ipr, getIprDefinition, "ipr", interproCategoryName)
        }
    ]);

    const functionLine = computed(() => summaryLine(peptideData.value?.faCounts.all, "an annotation"));

    return { annotations, functionLine };
}
