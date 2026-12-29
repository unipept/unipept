import { ref, watch } from "vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import { atRank } from "@/logic/ontology/taxonomic/TaxonRanks";
import useOntologyStore from "@/store/OntologyStore";

/** Looks up the names of the taxa, and which taxa they are in. When that fails, a taxon has its id as a name. */
export default function useTaxonNames(ids: () => NcbiId[]) {
    const ontology = useOntologyStore();
    const isLoading = ref(false);
    const hasFailed = ref(false);
    const tries = ref(0);

    watch([ids, tries], async ([taxa], _, onCleanup) => {
        let isLast = true;
        onCleanup(() => isLast = false);
        isLoading.value = true;
        let isFound = true;
        try {
            await ontology.updateNcbiOntology(taxa);
        } catch (error) {
            console.warn("The names of the taxa could not be looked up", error);
            isFound = false;
        }
        if (isLast) {
            isLoading.value = false;
            hasFailed.value = !isFound;
        }
    }, { immediate: true });

    // The ontology itself is not reactive, so these also depend on the end of the lookup
    const taxon = (id: NcbiId) => isLoading.value ? undefined : ontology.getNcbiDefinition(id);
    const nameOf = (id: NcbiId) => taxon(id)?.name ?? `Taxon ${id}`;
    /** The id of the taxon at a rank that a taxon is in, or 0. */
    const taxonAt = (id: NcbiId, rank: NcbiRank) => atRank(taxon(id)?.lineage ?? [], rank);

    const retry = () => {
        tries.value++;
    };

    return { isLoading, hasFailed, retry, nameOf, taxonAt };
}
