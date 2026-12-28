import { ref } from "vue";
import { defineStore } from "pinia";
import PathwayPilotCommunicator, { CompoundInfo, EcInfo, PathwayInfo } from "@/logic/communicators/PathwayPilotCommunicator";

const usePathwayPilotMappingStore = defineStore("pathwayPilotMappingStore", () => {
    const communicator = new PathwayPilotCommunicator();

    const pathwayMapping = ref<Map<string, PathwayInfo> | undefined>(undefined);
    const ecMapping = ref<Map<string, EcInfo> | undefined>(undefined);
    const compoundMapping = ref<Map<string, CompoundInfo> | undefined>(undefined);

    // Keyed by pathway ID, so all analyses and the comparative views share one cache.
    const getVisualizationData = cached(id => communicator.fetchPathwayVisualization(id));
    const getSteps = cached(id => communicator.fetchPathwaySteps(id));

    const fetchMappings = async () => {
        if (pathwayMapping.value && ecMapping.value && compoundMapping.value) {
            return;
        }

        const [pathway, ec, compound] = await Promise.all([
            communicator.fetchPathwayMapping(),
            communicator.fetchEcMapping(),
            communicator.fetchCompoundMapping()
        ]);

        pathwayMapping.value = pathway;
        ecMapping.value = ec;
        compoundMapping.value = compound;
    };

    return { pathwayMapping, ecMapping, compoundMapping, fetchMappings, getVisualizationData, getSteps };
});

/** Fetches everything once: again only after it failed. */
function cached<T>(fetch: (id: string) => Promise<T>): (id: string) => Promise<T> {
    const results = new Map<string, Promise<T>>();
    return id => {
        const result = results.get(id) ?? fetch(id);
        if (!results.has(id)) {
            result.catch(() => results.delete(id));
            results.set(id, result);
        }
        return result;
    };
}

export default usePathwayPilotMappingStore;
