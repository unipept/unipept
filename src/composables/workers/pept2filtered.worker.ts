import {ShareableMap} from "shared-memory-datastructures";
import type {Pept2filteredData} from "@/composables/communication/unipept/usePept2filtered";
import {apiFilter} from "@/composables/communication/unipept/apiFilter";
import PeptideData from "@/logic/ontology/peptides/PeptideData";
import PeptideDataSerializer from "@/logic/ontology/peptides/PeptideDataSerializer";
import { once } from "@/logic/communicators/Patience";
import Pept2dataCommunicator from "@/logic/communicators/unipept/peptide/Pept2dataCommunicator";

self.onunhandledrejection = (event) => {
    // This will propagate to the main thread's `onerror` handler
    throw event.reason;
};

self.onmessage = async (event) => {
    const result = await process(event.data);
    self.postMessage(result);
};

const process = async ({
    peptides,
    equate,
    tryptic,
    useCrap,
    filter,
    baseUrl,
    batchSize,
    parallelRequests
}: Pept2filteredData) => {
    const result = new ShareableMap<string, PeptideData>({ serializer: new PeptideDataSerializer() });
    const crapFilteredPeptides: string[] = [];

    const communicator = new Pept2dataCommunicator(baseUrl, once, batchSize, parallelRequests);
    const settings = { equate_il: equate, tryptic, report_taxa: true, filter: apiFilter(filter) };
    await communicator.process(peptides, settings, peptide => {
        if (useCrap && peptide.crap_filtered) {
            crapFilteredPeptides.push(peptide.sequence);
        } else {
            result.set(peptide.sequence, PeptideData.createFromPeptideDataResponse(peptide));
        }
    });

    return {
        peptToDataTransferable: result.toTransferableState(),
        crapFilteredPeptides
    };
}
