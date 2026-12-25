import {AnalysisConfig} from "@/store/AnalysisConfig";
import {computed, ref} from "vue";
import {AnalysisStatus} from "@/store/AnalysisStatus";
import useOntologyStore from "@/store/OntologyStore";
import useProteinProcessor from "@/composables/processing/protein/useProteinProcessor";
import {defineStore} from "pinia";
import useEcProcessor from "@/composables/processing/functional/useEcProcessor";
import useGoProcessor from "@/composables/processing/functional/useGoProcessor";
import useInterproProcessor from "@/composables/processing/functional/useInterproProcessor";
import usePept2filtered from "@/composables/communication/unipept/usePept2filtered";
import CountTable from "@/logic/processors/CountTable";
import useNcbiTreeProcessor from "@/composables/processing/taxonomic/useNcbiTreeProcessor";
import {ShareableMap} from "shared-memory-datastructures";

const usePeptideAnalysisStore = (
    _id: string,
    _peptide: string,
    _config: AnalysisConfig
) => defineStore(`peptideAnalyssiStore/${_id}`, () => {
    const ontologyStore = useOntologyStore();

    // ===============================================================
    // ======================== REFERENCES ===========================
    // ===============================================================

    const status = ref<AnalysisStatus>(AnalysisStatus.Pending);
    const analysisError = ref<string>("");

    const id = ref<string>(_id);
    const peptide = ref<string>(_peptide);
    const config = ref<AnalysisConfig>(_config);

    // ===============================================================
    // ======================== PROCESSORS ===========================
    // ===============================================================

    const { peptideData: peptideToData, process: processPept2Filtered } = usePept2filtered();
    const { proteins, process: processProteins } = useProteinProcessor();

    const { countTable: ecTable, trust: ecTrust, ecToPeptides, process: processEc } = useEcProcessor();
    const { countTable: goTable, trust: goTrust, goToPeptides, process: processGo } = useGoProcessor();
    const { countTable: iprTable, trust: iprTrust, iprToPeptides, process: processInterpro } = useInterproProcessor();

    const { root: ncbiTree, process: processNcbiTree } = useNcbiTreeProcessor();

    const lca = computed(() => peptideToData.value?.get(peptide.value)?.lca ?? 1);
    const lineage = computed(() => peptideToData.value?.get(peptide.value)?.lineage ?? []);
    /** Whether the peptide matches more proteins than the API returns, so that the result is about the first ones. */
    const cutoffUsed = computed(() => peptideToData.value?.get(peptide.value)?.cutoffUsed ?? false);

    const analyse = async () => {
        status.value = AnalysisStatus.Running;
        analysisError.value = "";

        try {
            await processProteins(peptide.value, config.value.equate, config.value.tryptic);

            const peptideTableMap = new ShareableMap<string, number>();
            peptideTableMap.set(peptide.value, 1);

            const peptideTable: CountTable<string> = new CountTable(peptideTableMap);

            await processPept2Filtered([peptide.value], config.value.equate, config.value.useCrap, undefined, config.value.tryptic);

            await processEc(peptideTable, peptideToData.value!);
            await processGo(peptideTable, peptideToData.value!);
            await processInterpro(peptideTable, peptideToData.value!);

            // Add all organism IDs for which we need detailed information from the NCBI ontology
            const lcaSet: Set<number> = new Set();
            const lcaProteinMap = new ShareableMap<number, number>();
            lcaSet.add(lca.value);
            for (const protein of proteins.value) {
                lcaSet.add(protein.taxonId);
                lcaProteinMap.set(protein.taxonId, (lcaProteinMap.get(protein.taxonId) || 0) + 1);
            }
            for (const ncbiId of lineage.value) {
                if (ncbiId !== null) {
                    lcaSet.add(ncbiId);
                }
            }
            const lcaProteinCountTable = new CountTable(lcaProteinMap);

            await ontologyStore.updateEcOntology(Array.from(ecToPeptides.value!.keys()));
            await ontologyStore.updateGoOntology(Array.from(goToPeptides.value!.keys()));
            await ontologyStore.updateIprOntology(Array.from(iprToPeptides.value!.keys()));
            await ontologyStore.updateNcbiOntology([...lcaSet]);

            processNcbiTree(lcaProteinCountTable);

            status.value = AnalysisStatus.Finished;
        } catch (error) {
            status.value = AnalysisStatus.Failed;
            analysisError.value = error ? String(error) : "Unknown error";
        }
    }

    return {
        id,
        peptide,
        config,
        status,
        analysisError,

        peptideToData,
        proteins,
        lca,
        ncbiTree,
        commonLineage: lineage,
        cutoffUsed,
        ecTable,
        ecTrust,
        ecToPeptides,
        goTable,
        goTrust,
        goToPeptides,
        iprTable,
        iprTrust,
        iprToPeptides,

        analyse
    }
})();

export type PeptideAnalysisStore = ReturnType<typeof usePeptideAnalysisStore>;

export default usePeptideAnalysisStore;
