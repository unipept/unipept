/** Taxa whose proteins have the same functional annotations. */
export interface TaxaAnnotations {
    taxa: number[];
    /** Places in the keys of `fa.data` of the same peptide, in the order in which the API writes them. */
    annotations: number[];
}

type PeptideDataResponse = {
    lca: number,
    lineage: (number | null)[],
    fa:
        {
            counts:
                {
                    all: number,
                    EC: number,
                    GO: number,
                    IPR: number
                },
            data: any
        },
    taxa: number[],
    taxa_fa?: TaxaAnnotations[],
    cutoff_used: boolean,
    crap_filtered: boolean
};

export default PeptideDataResponse;
