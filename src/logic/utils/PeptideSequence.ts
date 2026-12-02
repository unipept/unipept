export const MIN_PEPTIDE_LENGTH = 5;
export const MAX_PEPTIDE_LENGTH = 50;

/** Whether a sequence can be analysed as a single peptide: only letters, and a length within the limits. */
export function isValidPeptide(sequence: string): boolean {
    return /^[A-Za-z]+$/.test(sequence) && sequence.length >= MIN_PEPTIDE_LENGTH && sequence.length <= MAX_PEPTIDE_LENGTH;
}

/** Validation rules for a text field that holds a single peptide. */
export const peptideRules = [
    (value: string) => /^[A-Za-z]+$/.test(value) || "Peptide can only consist of letters",
    (value: string) => (value.length >= MIN_PEPTIDE_LENGTH && value.length <= MAX_PEPTIDE_LENGTH)
        || `Peptide should consist of ${MIN_PEPTIDE_LENGTH} to ${MAX_PEPTIDE_LENGTH} characters`
];

/** The result page of a single peptide. The tryptic setting is only in the query when it is on. */
export function singlePeptideRoute(sequence: string, equate: boolean, tryptic: boolean) {
    return {
        name: "spaResult",
        params: { sequence: sequence.toUpperCase() },
        query: { equate: equate.toString(), ...(tryptic ? { tryptic: "true" } : {}) }
    };
}
