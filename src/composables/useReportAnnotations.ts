import { computed } from "vue";
import type { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import useOntologyStore from "@/store/OntologyStore";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import useCsvDownload, { type TableFormat, tableFileName } from "@/composables/useCsvDownload";
import type { RankedTerm } from "@/components/analysis/single/parts/RankedTermList.vue";
import type CountTable from "@/logic/processors/CountTable";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";
import { DEFAULT_PERCENTAGE } from "@/logic/processors/functional/FunctionalAggregation";
import {
    type AnnotationKind,
    annotationCode,
    annotationCounts,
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
    /** The number of matched proteins with at least one annotation of this kind. */
    annotated: number;
    /** The number of those proteins and of the terms, as a line. */
    counts: string;
    /** The text of a card without terms. */
    empty: string;
    rows: TermRow[];
}

/** The name and the namespace of a term without a definition. */
const UNKNOWN = "Unknown";

/** The rows of a table whose code, name or detail contains the filter. */
export const filterRows = (rows: TermRow[], filter: string) =>
    rows.filter(row => matchesFilter([row.id, row.code, row.name, row.detail ?? ""], filter));

/** Exports the rows of a table of a peptide as they are on screen, in a format. */
export function useTermTableDownload() {
    const { download } = useCsvDownload();

    const downloadTable = (peptide: string, annotation: Annotation, rows: TermRow[], format: TableFormat) => {
        const lines = rows.map(row => [row.count.toString(), row.code, row.name]);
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
            const namespace = definition(id)?.namespace ?? UNKNOWN;
            return {
                id,
                code: annotationCode(id),
                name: definition(id)?.name ?? UNKNOWN,
                namespace,
                detail: detail?.(namespace),
                count: proteinCounts?.[id] ?? 0,
                url: annotationUrl(kind, id)
            };
        })
        .sort((a, b) => b.count - a.count);

    const summaryLine = (annotated: number | undefined, item: string) =>
        annotationSummary(annotated ?? 0, assay.proteins.length, item, assay.cutoffUsed);

    /** Why a card has no terms: no protein has one, or each term is on too few proteins for the list. */
    const emptyLine = (annotated: number, item: string) =>
        `${summaryLine(annotated, item)}${annotated > 0 ? `, but no term is on more than ${DEFAULT_PERCENTAGE}% of them` : ""}.`;

    const annotation = (
        kind: Pick<Annotation, "slug" | "title" | "column" | "file">,
        term: [string, string],
        item: string,
        rows: TermRow[],
        annotated = 0
    ): Annotation => ({
        ...kind, annotated, rows, counts: annotationCounts(annotated, rows.length, term), empty: emptyLine(annotated, item)
    });

    const annotations = computed(() => [
        annotation(
            { slug: "go-terms", title: "GO terms", column: "go term", file: "go" },
            ["term", "terms"],
            "a GO term",
            // A term without a definition has no namespace, so it has no place in the card
            termRows(assay.goTable, peptideData.value?.go, getGoDefinition, "go").filter(row => row.namespace !== UNKNOWN),
            peptideData.value?.faCounts.go
        ),
        annotation(
            { slug: "ec-numbers", title: "EC numbers", column: "ec number", file: "ec" },
            ["number", "numbers"],
            "an EC number",
            termRows(assay.ecTable, peptideData.value?.ec, getEcDefinition, "ec"),
            peptideData.value?.faCounts.ec
        ),
        annotation(
            { slug: "interpro", title: "InterPro", column: "ipr entry", file: "ipr" },
            ["entry", "entries"],
            "an InterPro entry",
            termRows(assay.iprTable, peptideData.value?.ipr, getIprDefinition, "ipr", interproCategoryName),
            peptideData.value?.faCounts.ipr
        )
    ]);

    const functionLine = computed(() => summaryLine(peptideData.value?.faCounts.all, "an annotation"));

    return { annotations, functionLine };
}
