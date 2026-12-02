import { formatNumber } from "@/logic/utils/Formatting";

const ROOT_ID = 1;

/** Ranks that do not name a level, so that a sentence names only the taxon. */
const UNNAMED_RANKS = ["", "no rank", "clade"];

const plural = (count: number, singular: string, pluralForm: string) =>
    `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`;

/**
 * The result of the taxonomic analysis in one line, for example "4 proteins in 3 organisms, all in the genus
 * Blautia". The line names the lowest common ancestor only when it is not the root.
 *
 * @param moreThan The peptide matches more proteins than the API returns, so `proteins` is a lower limit.
 */
export function taxonomySummary(
    proteins: number,
    organisms: number,
    lca: { id: number, name: string, rank: string } | undefined,
    moreThan = false
): string {
    const counts = `${moreThan ? "More than " : ""}${plural(proteins, "protein", "proteins")} in ${plural(organisms, "organism", "organisms")}`;

    if (!lca || lca.id === ROOT_ID) {
        return counts;
    }

    const rank = UNNAMED_RANKS.includes(lca.rank) ? "" : `the ${lca.rank} `;
    return `${counts}, all in ${rank}${lca.name}`;
}

/**
 * How many of the matched proteins have an annotation, in one line, for example "3 of the 4 matched proteins have an
 * annotation" or "1 of the 4 matched proteins has a GO term".
 *
 * @param item One annotation in running text, with its article, such as "a GO term".
 * @param first The peptide matches more proteins than the API returns, and the counts are of the first proteins.
 */
export function annotationSummary(annotated: number, proteins: number, item = "an annotation", first = false): string {
    const matched = `${first ? "first " : ""}${plural(proteins, "matched protein", "matched proteins")}`;

    if (annotated === 0) {
        return `No matched protein has ${item}`;
    }
    if (proteins === 1 && !first) {
        return `The matched protein has ${item}`;
    }
    if (annotated === proteins && !first) {
        return `All ${matched} have ${item}`;
    }
    return `${formatNumber(annotated)} of the ${matched} ${annotated === 1 ? "has" : "have"} ${item}`;
}

/**
 * The number of matched proteins with one kind of annotation and the number of its terms, for example "7 697 proteins
 * · 12 terms".
 *
 * @param term The singular and the plural of one annotation, such as ["term", "terms"].
 */
export function annotationCounts(proteins: number, terms: number, term: [string, string]): string {
    return `${plural(proteins, "protein", "proteins")} · ${plural(terms, ...term)}`;
}

/** A number of proteins, for example "620 proteins" or "1 protein". */
export function proteinCount(proteins: number): string {
    return plural(proteins, "protein", "proteins");
}

/** The number of matched proteins in one line, for example "4 UniProt entries". */
export function proteinSummary(proteins: number, moreThan = false): string {
    return `${moreThan ? "More than " : ""}${plural(proteins, "UniProt entry", "UniProt entries")}`;
}

/** A kind of functional annotation: GO terms, EC numbers or InterPro entries. */
export type AnnotationKind = "go" | "ec" | "ipr";

/**
 * The codes of the references of a protein to one kind of annotation, each with the prefix of its kind, such as "EC" or
 * "IPR". The API gives some references with the prefix ("EC:4.2.1.46", "GO:0005524") and some without ("IPR005888").
 * Empty references are left out.
 */
export function annotationReferences(prefix: string, references: string[]): string[] {
    return [...new Set(references
        .map(reference => reference.trim())
        .filter(reference => reference !== "")
        .map(reference => reference.startsWith(`${prefix}:`) ? reference : `${prefix}:${reference}`))];
}

/** The page of an annotation, such as "GO:0005524", "EC:3.1.3.3" or "IPR:IPR020818", on an external site. */
export function annotationUrl(kind: AnnotationKind, code: string): string {
    switch (kind) {
        case "go":
            return `http://amigo.geneontology.org/amigo/search/ontology?q=${code}`;
        case "ec":
            return `https://www.uniprot.org/uniprot/?query=${code}`;
        case "ipr":
            return `https://www.ebi.ac.uk/interpro/search/text/${code.substring(4)}/#table`;
    }
}

/** The code of an annotation as the report shows it: "IPR:020818" for "IPR:IPR020818", other codes as they are. */
export function annotationCode(code: string): string {
    return code.replace(":IPR", ":");
}

/** The name of an InterPro category in lower case, such as "domain", or with a capital, such as "Domain". PTM is in capitals. */
export function interproCategoryName(category: string, capital = false): string {
    const name = category.toLowerCase();
    if (name === "ptm") {
        return "PTM";
    }
    return capital ? name.charAt(0).toUpperCase() + name.slice(1) : name;
}

/** The proteins with the most annotations of all kinds first. Proteins with as many annotations keep their order. */
export function byAnnotationCount<T extends { annotations: Record<AnnotationKind, unknown[]> }>(proteins: T[]): T[] {
    const total = (protein: T) => Object.values(protein.annotations).reduce((sum, list) => sum + list.length, 0);
    return [...proteins].sort((a, b) => total(b) - total(a));
}

/** Whether one of the texts contains the filter, ignoring case. An empty filter matches everything. */
export function matchesFilter(texts: string[], filter: string): boolean {
    const query = filter.trim().toLowerCase();
    return query === "" || texts.some(text => text.toLowerCase().includes(query));
}

/** A matched protein in a table: its annotations are the codes as the report shows them. */
export interface ProteinTableEntry {
    id: string;
    name: string;
    organism: string;
    taxonId: number;
    annotations: Record<AnnotationKind, { code: string }[]>;
}

/**
 * The rows of the table of matched proteins, with a header row: UniProt accession, protein name, organism, NCBI taxon
 * id, and the GO terms, EC numbers and InterPro entries, each list in one cell, separated by "; ". The proteins keep
 * their order.
 */
export function proteinTable(proteins: ProteinTableEntry[]): string[][] {
    const codes = (annotations: { code: string }[]) => annotations.map(annotation => annotationCode(annotation.code)).join("; ");
    return [
        ["uniprot accession", "protein name", "organism", "ncbi taxon id", "go terms", "ec numbers", "interpro entries"],
        ...proteins.map(protein => [
            protein.id,
            protein.name,
            protein.organism,
            protein.taxonId.toString(),
            codes(protein.annotations.go),
            codes(protein.annotations.ec),
            codes(protein.annotations.ipr)
        ])
    ];
}

/**
 * The cause of a failed analysis, as far as the error text tells it:
 * - connection: no response, because the browser is offline or the request did not reach the service;
 * - server: the service answered with a server error (5xx);
 * - busy: the service answered that it got too many requests (429);
 * - other: any other error.
 */
export type AnalysisFailure = "connection" | "server" | "busy" | "other";

/** The messages of fetch for a request without a response, in Chromium, Firefox and Safari. */
const NO_RESPONSE = /Failed to fetch|NetworkError when attempting to fetch resource|Load failed/;

/** The status code in the error of NetworkUtils for a response that is not OK. */
const STATUS = /Request failed: (\d{3})\b/;

/**
 * The cause of a failed analysis, from the text of its error.
 *
 * @param error The error of the analysis as text, such as "TypeError: Failed to fetch".
 * @param online Whether the browser has a network connection (navigator.onLine).
 */
export function analysisFailure(error: string, online: boolean): AnalysisFailure {
    const status = STATUS.exec(error);
    if (status) {
        const code = Number(status[1]);
        if (code === 429) {
            return "busy";
        }
        return code >= 500 ? "server" : "other";
    }

    return !online || NO_RESPONSE.test(error) ? "connection" : "other";
}

/** The title and the text of the callout for a failed analysis of a peptide. */
export function analysisFailureMessage(failure: AnalysisFailure, peptide: string): { title: string, text: string } {
    switch (failure) {
        case "connection":
            return {
                title: "No connection to the Unipept service",
                text: `The analysis of ${peptide} did not finish. Check your internet connection and try again.`
            };
        case "server":
            return {
                title: "The Unipept service has a problem",
                text: `The analysis of ${peptide} did not finish. This is a problem on our side. Try again in a few minutes.`
            };
        case "busy":
            return {
                title: "Too many requests",
                text: "The Unipept service is busy. Wait a moment and try again."
            };
        default:
            return {
                title: "The analysis failed",
                text: `Something went wrong while analysing ${peptide}. Try again.`
            };
    }
}

/** The page of QuickGO with the annotations of the given GO terms, such as "GO:0006096". */
export function quickGoUrl(codes: string[]): string {
    return `https://www.ebi.ac.uk/QuickGO/annotations?goId=${codes.join(",")}`;
}

/** The PNG chart of QuickGO of the given GO terms and their ancestors, with or without the key of the colours. */
export function quickGoChartUrl(codes: string[], key: boolean): string {
    return `https://www.ebi.ac.uk/QuickGO/services/ontology/go/terms/${[...codes].sort().join(",")}/chart?showKey=${key}`;
}

/** The file name of the GO chart of a peptide in a namespace, such as "unipept_AALTER_go_biological_process_chart.png". */
export function goChartFileName(peptide: string, namespace: string): string {
    return `unipept_${peptide}_go_${namespace.toLowerCase().replace(/\s+/g, "_")}_chart.png`;
}

/** The line below the title of the GO chart, such as "Biological process · the 3 most frequent terms and their ancestors". */
export function goChartSubtitle(namespace: string, terms: number): string {
    const what = terms === 1 ? "the most frequent term and its ancestors" : `the ${terms} most frequent terms and their ancestors`;
    return `${namespace} · ${what}`;
}

/** A taxon as the lineage table needs it: its name, its rank and the ids of its lineage (null for a rank it has not). */
export interface LineageTableTaxon {
    name: string;
    rank: string;
    lineage: (number | null)[];
}

/**
 * The rows of the lineage table of the matched proteins, with a header row: one row per organism (the taxon of a
 * protein) with its name, its NCBI taxon id, its number of proteins and the name of its ancestor at each rank, in the
 * order of `ranks`. A taxon of the lineage goes in the column of its own rank, as in the icicle; a rank without a taxon
 * is an empty cell. Most proteins first, then by name.
 *
 * @param taxonIds The taxon id of every matched protein.
 * @param definition The taxon of an id, if it is known.
 * @param ranks The names of the ranks, in order from the top.
 */
export function lineageTable(
    taxonIds: number[],
    definition: (id: number) => LineageTableTaxon | undefined,
    ranks: string[]
): string[][] {
    const counts = new Map<number, number>();
    for (const id of taxonIds) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
    }

    const rows = [...counts].map(([id, count]) => {
        const taxon = definition(id);
        const names = new Map<string, string>();
        for (const ancestor of taxon?.lineage ?? []) {
            const known = ancestor === null || ancestor < 0 ? undefined : definition(ancestor);
            if (known && !names.has(known.rank)) {
                names.set(known.rank, known.name);
            }
        }
        return { name: taxon?.name ?? "", id, count, ranks: ranks.map(rank => names.get(rank) ?? "") };
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return [
        ["organism", "ncbi taxon id", "proteins", ...ranks],
        ...rows.map(row => [row.name, row.id.toString(), row.count.toString(), ...row.ranks])
    ];
}
