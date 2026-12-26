import useBlobDownload from "@/composables/useBlobDownload";
import type { DownloadChoice } from "@/composables/useDownloadMenu";

/** A format of a table download: the separator of the cells and the extension of the file. */
export interface TableFormat extends DownloadChoice {
    separator: string;
    extension: "csv" | "tsv";
}

/** The formats of a table download, as in the export of a metaproteomics analysis. */
export const TABLE_FORMATS: TableFormat[] = [
    { key: "comma", title: "Comma separated", subtitle: "CSV, international", separator: ",", extension: "csv" },
    { key: "semicolon", title: "Semicolon separated", subtitle: "CSV, European", separator: ";", extension: "csv" },
    { key: "tab", title: "Tab separated", subtitle: "TSV", separator: "\t", extension: "tsv" }
];

/** The name of the file of a table: the base name with the extension of the format. */
export const tableFileName = (base: string, format: TableFormat) => `${base}.${format.extension}`;

/** The rows as CSV text: a cell with the separator, a quote or a line break is quoted, with its quotes doubled. */
export const createCsvString = (data: string[][], separator = ";") => {
    return data.map(row =>
        row.map(cell => {
            cell = cell.toString();
            if (cell.includes(separator) || cell.includes("\"") || cell.includes("\n") || cell.includes("\r")) {
                return `"${cell.replace(/"/g, "\"\"")}"`;
            }
            return cell;
        }).join(separator)
    ).join("\n");
};

/** Saves rows as a CSV file. Gives false when the user cancels, and fails when the file cannot be saved. */
export default function useCsvDownload() {
    const { saveBlobAs } = useBlobDownload();

    const download = (data: string[][], filename: string, separator = ";"): Promise<boolean> =>
        saveBlobAs(new Blob([createCsvString(data, separator)], { type: "text/csv;charset=utf-8" }), filename);

    return { download };
}
