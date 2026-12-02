import {DEFAULT_API_BASE_URL, DEFAULT_ONTOLOGY_BATCH_SIZE} from "@/logic/Constants";
import NcbiResponseCommunicator from "@/logic/communicators/unipept/taxonomic/NcbiResponseCommunicator";
import {NcbiTaxon} from "@/logic/ontology/taxonomic/Ncbi";
import {markRaw} from "vue";

export default function useNcbiOntology(
    baseUrl = DEFAULT_API_BASE_URL,
    batchSize = DEFAULT_ONTOLOGY_BATCH_SIZE
) {
    const ontology = new Map<number, NcbiTaxon>();

    /**
     * Looks up the taxa that are not in the ontology yet, each once, and with withLineages also the taxa in their
     * lineages.
     */
    const update = async (
        ids: number[],
        withLineages = true
    ) => {
        ids = [...new Set(ids)].filter(id => !ontology.has(id) && id !== null);
        if (ids.length === 0) {
            return;
        }

        const ncbiCommunicator = new NcbiResponseCommunicator(baseUrl, batchSize);
        const responses = await ncbiCommunicator.getResponses(ids);

        // Stores every taxon in the lineages of the requested taxa
        const lineageIds = new Set<number>();
        for (const response of responses) {
            ontology.set(
                response.id,
                {
                    id: response.id,
                    name: response.name,
                    rank: response.rank,
                    lineage: response.lineage
                }
            );

            if (withLineages) {
                for (const id of response.lineage) {
                    if (id !== null && id !== -1) {
                        lineageIds.add(Math.abs(id));
                    }
                }
            }
        }

        if (withLineages) {
            await update([...lineageIds], false);
        }
    }

    return {
        ontology: markRaw(ontology),
        update
    }
}
