import PeptideData from "@/logic/ontology/peptides/PeptideData";
import {ShareableMap} from "shared-memory-datastructures";
import PeptideTrust from "@/types/PeptideTrust";
import CountTable from "@/logic/processors/CountTable";
import {markRaw, shallowRef} from "vue";

export default function usePeptideTrustProcessor() {
    const trust = shallowRef<PeptideTrust>();

    const process = (
        countTable: CountTable<string>,
        peptideData: ShareableMap<string, PeptideData>,
        crapFilteredPeptides: string[] = []
    ): void => {
        let matchedPeptides = 0;
        const missedPeptides: string[] = [];
        let missedCount = 0;
        let crapFilteredCount = 0;
        const crapSet = new Set(crapFilteredPeptides);

        for (const [peptide, count] of countTable.counts.entries()) {
            if (peptideData.has(peptide)) {
                matchedPeptides += count;
            } else if (crapSet.has(peptide)) {
                crapFilteredCount += count;
            } else {
                missedPeptides.push(peptide);
                missedCount += count;
            }
        }

        trust.value = markRaw({
            missedPeptides,
            missedCount,
            crapFilteredPeptides,
            crapFilteredCount,
            matchedPeptides,
            searchedPeptides: countTable.totalCount
        });
    }

    return {
        trust,
        process
    };
}
