import useFunctionalProcessor from "@/composables/processing/functional/useFunctionalProcessor";
import { DEFAULT_PERCENTAGE } from "@/logic/processors/functional/FunctionalAggregation";
import {ShareableMap} from "shared-memory-datastructures";
import PeptideData from "@/logic/ontology/peptides/PeptideData";
import {markRaw, shallowRef} from "vue";
import FunctionalTrust from "@/types/FunctionalTrust";
import CountTable from "@/logic/processors/CountTable";

export default function useInterproProcessor() {
    const countTable = shallowRef<CountTable<string>>();
    const trust = shallowRef<FunctionalTrust>();
    const iprToPeptides = shallowRef<Map<string, string[]>>();
    const peptidesFunctions = shallowRef<Map<string, string[]>>();

    const { process: processFunctional } = useFunctionalProcessor();

    const process = async (
        peptideCounts: CountTable<string>,
        peptideData: ShareableMap<string, PeptideData>,
        percentage = DEFAULT_PERCENTAGE
    ) => {
        const peptideDataTransferable = peptideData.toTransferableState();
                const peptideCountsTransferable = peptideCounts.counts.toTransferableState();

        const processed = await processFunctional({
            countsMapTransferable: peptideCountsTransferable,
            peptideDataTransferable: peptideDataTransferable,
            percentage,
            termPrefix: "ipr",
            proteinCountProperty: "ipr"
        });

        const countTableMap = ShareableMap.fromTransferableState<string, number>(processed.sortedCountsTransferable);

        countTable.value = markRaw(new CountTable(countTableMap, processed.annotatedCount));
        trust.value = {
            annotatedItems: processed.annotatedCount,
            totalItems: peptideCounts.totalCount
        }
        iprToPeptides.value = markRaw(processed.itemToPeptides);
        peptidesFunctions.value = markRaw(processed.peptidesFunctions);
    }

    return {
        countTable,
        trust,
        iprToPeptides,
        peptidesFunctions,

        process
    }
}
