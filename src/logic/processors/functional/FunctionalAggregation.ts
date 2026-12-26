import {ShareableMap, TransferableState} from "shared-memory-datastructures";
import PeptideDataSerializer from "@/logic/ontology/peptides/PeptideDataSerializer";
import PeptideData from "@/logic/ontology/peptides/PeptideData";

/** A peptide has the terms that are on more than this percentage of its proteins with an annotation of that kind. */
export const DEFAULT_PERCENTAGE = 5;

export interface FunctionalAggregationInput {
    countsMapTransferable: TransferableState;
    peptideDataTransferable: TransferableState;
    percentage: number;
    termPrefix: "ec" | "go" | "ipr";
    proteinCountProperty: "all" | "ec" | "go" | "ipr";
}

export interface FunctionalAggregationOutput {
    sortedCountsTransferable: TransferableState;
    itemToPeptides: Map<string, string[]>;
    annotatedCount: number;
    peptidesFunctions: Map<string, string[]>;
}

export const aggregateFunctions = async ({
    countsMapTransferable,
    peptideDataTransferable,
    percentage,
    termPrefix,
    proteinCountProperty
}: FunctionalAggregationInput): Promise<FunctionalAggregationOutput> => {
    const peptideToResponseMap = ShareableMap.fromTransferableState<string, PeptideData>(peptideDataTransferable, { serializer: new PeptideDataSerializer()});
    const peptideCounts = ShareableMap.fromTransferableState<string, number>(countsMapTransferable);

    // First we count the amount of peptides per unique code. Afterwards, we can fetch definitions for all these
    // terms and split them on namespace.
    const countsPerCode = new ShareableMap<string, number>();
    // Keeps track of how many peptides are associated with at least one annotation
    let annotatedCount = 0;

    const itemToPeptides: Map<string, string[]> = new Map();
    // For functional analysis: map each peptide to all terms (not filtered by percentage)
    const peptidesFunctions: Map<string, string[]> = new Map();

    for (const [peptide, peptideCount] of peptideCounts) {
        const peptideData = peptideToResponseMap.get(peptide);

        if (!peptideData) {
            continue;
        }

        const proteinCount: number = peptideData.faCounts[proteinCountProperty];
        const terms: Record<string, number> = peptideData[termPrefix];

        for (const [term, proteinCountOfTerm] of Object.entries(terms)) {
            if ((proteinCountOfTerm / proteinCount) * 100 > percentage) {
                countsPerCode.set(term, (countsPerCode.get(term) || 0) + peptideCount);
            }

            if (!itemToPeptides.has(term)) {
                itemToPeptides.set(term, []);
            }
            itemToPeptides.get(term)!.push(peptide);
        }

        const termsForPeptide = Object.keys(terms);
        if (termsForPeptide.length > 0) {
            peptidesFunctions.set(peptide, termsForPeptide);
        }

        // If there is at least one protein that belongs to this peptide annotated with an annotation of the
        // kind we're currently investigating, we should increase the annotation count.
        if (proteinCount > 0) {
            annotatedCount += peptideCount;
        }
    }

    // Counts per code is guaranteed to be sorted by count (note that JS Maps return values in the order they were
    // inserted!)
    // const sortedCounts: Map<string, number> = new Map([...countsPerCode].sort(
    //     ([code1, count1]: [string, number], [code2, count2]: [string, number]) => count2 - count1
    // ));

    return {
        sortedCountsTransferable: countsPerCode.toTransferableState(),
        itemToPeptides,
        annotatedCount,
        peptidesFunctions
    };
};
