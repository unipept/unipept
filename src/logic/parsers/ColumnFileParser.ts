export interface ColumnFileParserInput {
    linesBuffer: Uint8Array
    useFirstRowAsHeader: boolean
    sanitizeSequenceColumn: boolean
    selectedSequenceColumn: string
    selectedIntensitiesColumn: string
    delimiter: string
}

export interface ColumnFileParserOutput {
    columns: string[]
    rows: string[][]
    rawPeptides: string
    intensities: Map<string, number> | undefined,
    validPeptides: boolean,
    validIntensities: boolean
}

export const parseColumnFile = async ({
    linesBuffer,
    useFirstRowAsHeader,
    sanitizeSequenceColumn,
    selectedSequenceColumn,
    selectedIntensitiesColumn,
    delimiter
}: ColumnFileParserInput): Promise<ColumnFileParserOutput> => {
    const lines = new TextDecoder().decode(linesBuffer).split(/\r?\n/);

    const firstRow = lines[0].split(delimiter);
    const columns = useFirstRowAsHeader ? firstRow : firstRow.map((_, i) => `Column ${i + 1}`);

    const rows = lines
        .slice(useFirstRowAsHeader ? 1 : 0)
        .map(line => line.trim())
        .filter(line => line !== "")
        .map(line => line.split(delimiter));

    // -1 if the column is not in the table
    const sequenceIdx = columns.indexOf(selectedSequenceColumn);
    const intensityIdx = columns.indexOf(selectedIntensitiesColumn);

    if (sanitizeSequenceColumn && sequenceIdx >= 0) {
        for (const row of rows) {
            row[sequenceIdx] = stripPeptideSequence(row[sequenceIdx]);
        }
    }

    const validPeptides = sequenceIdx >= 0 && rows.every(row => isValidPeptide(row[sequenceIdx]));
    const validIntensities = intensityIdx < 0 || rows.every(row => !isNaN(parseFloat(row[intensityIdx])));

    return {
        columns,
        // The rows are only used for a preview, so the worker doesn't have to send back an entire file
        rows: rows.slice(0, 5),
        rawPeptides: validPeptides ? rows.map(row => row[sequenceIdx]).join("\n") : "",
        intensities: selectedIntensitiesColumn !== "" && validIntensities
            ? new Map<string, number>(rows.map(row => [row[sequenceIdx], parseFloat(row[intensityIdx])]))
            : undefined,
        validPeptides,
        validIntensities
    };
};

const stripPeptideSequence = function(peptide: string): string {
    // Regular expression to match PTMs (e.g., [modification]) and charge states (e.g., +2, -3, /+2, /-3)
    return peptide.replace(/\[.*?\]|\/?[+-]?\d+/g, '');
}

const isValidPeptide = function(sequence: string): boolean {
    // Regular expression to check if the string contains only letters
    return /^[A-Za-z]+$/.test(sequence);
}
