/** The numbers count every peptide as often as it is searched; the lists have each peptide once. */
export default interface PeptideTrust {
    missedPeptides: string[],
    missedCount: number,
    crapFilteredPeptides: string[],
    crapFilteredCount: number,
    matchedPeptides: number,
    searchedPeptides: number
}
