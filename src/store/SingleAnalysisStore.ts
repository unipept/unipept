import {computed, markRaw, ref, shallowRef} from "vue";
import {defineStore} from "pinia";
import usePept2filtered from "@/composables/communication/unipept/usePept2filtered";
import usePeptideProcessor from "@/composables/processing/peptide/usePeptideProcessor";
import usePeptideTrustProcessor from "@/composables/processing/peptide/usePeptideTrustProcessor";
import useEcProcessor from "@/composables/processing/functional/useEcProcessor";
import useGoProcessor from "@/composables/processing/functional/useGoProcessor";
import useInterproProcessor from "@/composables/processing/functional/useInterproProcessor";
import useOntologyStore from "@/store/OntologyStore";
import useTaxonomicProcessor from "@/composables/processing/taxonomic/useTaxonomicProcessor";
import useNcbiTreeProcessor from "@/composables/processing/taxonomic/useNcbiTreeProcessor";
import usePeptonizerStore, {PeptonizerStoreImport} from "@/store/PeptonizerAnalysisStore";
import usePathwayPilotStore, {PathwayPilotStoreImport} from "@/store/PathwayPilotStore";
import {AnalysisStatus} from "@/store/AnalysisStatus";
import {AnalysisConfig} from "@/store/AnalysisConfig";
import useCustomFilterStore from "@/store/CustomFilterStore";
import usePeptonizerScoreProcessor from "@/composables/processing/functional/usePeptonizerScoreProcessor";
import CountTable from "@/logic/processors/CountTable";
import {GoNamespace} from "@/logic/communicators/unipept/functional/GoResponse";
import useMetaData from "@/composables/communication/unipept/useMetaData";
import {ShareableMap, TransferableState} from "shared-memory-datastructures";
import PeptideData from "@/logic/ontology/peptides/PeptideData";
import PeptideDataSerializer from "@/logic/ontology/peptides/PeptideDataSerializer";

// Static queue for processing analyses sequentially
class AnalysisQueue {
    private static instance: AnalysisQueue;
    private queue: Array<() => Promise<void>> = [];
    private isProcessing: boolean = false;

    // eslint-disable-next-line @typescript-eslint/no-empty-function
    private constructor() {}

    public static getInstance(): AnalysisQueue {
        if (!AnalysisQueue.instance) {
            AnalysisQueue.instance = new AnalysisQueue();
        }
        return AnalysisQueue.instance;
    }

    public enqueue(task: () => Promise<void>): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            this.queue.push(async () => {
                try {
                    await task();
                    resolve();
                } catch (error) {
                    reject(error);
                }
            });
            
            this.processQueue();
        });
    }

    private async processQueue(): Promise<void> {
        if (this.isProcessing || this.queue.length === 0) {
            return;
        }

        this.isProcessing = true;
        
        try {
            const task = this.queue.shift();
            if (task) {
                await task();
            }
        } finally {
            this.isProcessing = false;
            if (this.queue.length > 0) {
                await this.processQueue();
            }
        }
    }
}

const useSingleAnalysisStore = (
    _id: string,
    _name: string,
    _rawPeptides: string,
    _config: AnalysisConfig,
    // Intensity values that can be used by the Peptonizer to improve accuracy of the analysis
    _peptideIntensities?: Map<string, number>
) => defineStore(`singleAnalysisStore/${_id}`, () => {
    const ontologyStore = useOntologyStore();
    const customFilterStore = useCustomFilterStore();
    const peptonizerStore = usePeptonizerStore(_id);
    const pathwayPilotStore = usePathwayPilotStore(_id);

    // ===============================================================
    // ======================== REFERENCES ===========================
    // ===============================================================

    const status = ref<AnalysisStatus>(AnalysisStatus.Pending);
    const filteringStatus = ref<AnalysisStatus>(AnalysisStatus.Finished);
    const lastAnalysed = ref<Date | undefined>(undefined);
    const analysisError = ref<string>("");

    const id = ref<string>(_id);
    const name = ref<string>(_name);
    const rawPeptides = shallowRef<string>(_rawPeptides);
    const config = ref<AnalysisConfig>({ ..._config });
    const intensities = shallowRef<Map<string, number> | undefined>(_peptideIntensities);

    const taxonomicFilter = ref<number>(1);
    const functionalFilter = ref<number>(5);
    const functionalProbabilityThreshold = ref<number>(0);

    // Set when the analysis is removed, so that no new Peptonizer runs for functional scores are started for it
    let disposed = false;
    // Taxonomic filter for which the current Peptonizer scores are computed, undefined if there are no scores
    const scoredTaxonomicFilter = ref<number>();

    // ===============================================================
    // ======================== PROCESSORS ===========================
    // ===============================================================
    const { peptideData: peptideToData, crapFilteredPeptides, process: processPept2Filtered } = usePept2filtered();

    const { databaseVersion, process: processMetadata } = useMetaData();
    const { countTable: peptidesTable, process: processPeptides } = usePeptideProcessor();
    const { countTable: filteredPeptidesTable, process: processFilteredPeptides } = usePeptideProcessor();
    const { trust: peptideTrust, process: processPeptideTrust } = usePeptideTrustProcessor();
    const { countTable: ecTable, trust: ecTrust, ecToPeptides, peptidesFunctions: ecPeptidesFunctions, process: processEc } = useEcProcessor();
    const { countTable: goTable, trust: goTrust, goToPeptides, peptidesFunctions: goPeptidesFunctions, process: processGo } = useGoProcessor();
    const { countTable: iprTable, trust: iprTrust, iprToPeptides, peptidesFunctions: iprPeptidesFunctions, process: processInterpro } = useInterproProcessor();
    const { countTable: lcaTable, lcaToPeptides, peptideToLca, process: processLca } = useTaxonomicProcessor();
    const { root: ncbiTree, nodes: ncbiTreeNodes, process: processNcbiTree } = useNcbiTreeProcessor();
    const { scores: ecScores, loading: ecScoresLoading, error: ecScoresError, process: processEcScores, cancel: cancelEcScores } = usePeptonizerScoreProcessor();
    const { scores: goScores, loading: goScoresLoading, error: goScoresError, process: processGoScores, cancel: cancelGoScores } = usePeptonizerScoreProcessor();
    const { scores: iprScores, loading: iprScoresLoading, error: iprScoresError, process: processIprScores, cancel: cancelIprScores } = usePeptonizerScoreProcessor();

    // ===============================================================
    // ========================= COMPUTED ============================
    // ===============================================================

    const peptides = computed(() =>
        rawPeptides.value.split("\n").map(p => p.trim()).filter(p => p.length > 0)
    );

    const filteredOrganism = computed(() => ncbiTreeNodes.value.get(taxonomicFilter.value));

    const scoresOutdated = computed(() => scoredTaxonomicFilter.value !== taxonomicFilter.value);

    const lastAnalysedString = computed(() => {
        if (!lastAnalysed.value) return "";

        const formatter = new Intl.DateTimeFormat(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "numeric",
            minute: "numeric"
        })

        return formatter.format(lastAnalysed.value);
    });

    // ===============================================================
    // ========================== METHODS ============================
    // ===============================================================

    const analyse = async (fetch: boolean = true) => {
        // Set status to running immediately to provide feedback to the user
        status.value = AnalysisStatus.Pending;

        // Scores of a previous analysis are no longer valid
        cancelScores();

        try {
            // Use the AnalysisQueue to ensure only one analysis runs at a time
            await AnalysisQueue.getInstance().enqueue(async () => {
                status.value = AnalysisStatus.Running;

                // The actual analysis logic
                await processPeptides(peptides.value!, config.value.equate, config.value.filter);

                if (fetch) {
                    const filter = customFilterStore.getFilterById(config.value.database);
                    await processPept2Filtered([...peptidesTable.value!.counts.keys()], config.value.equate, config.value.useCrap, filter, config.value.tryptic);

                    await processMetadata();
                    lastAnalysed.value = new Date();
                }

                processPeptideTrust(peptidesTable!.value!, peptideToData.value!, crapFilteredPeptides.value);

                await processLca(peptidesTable.value!, peptideToData.value!);
                await processEc(peptidesTable!.value!, peptideToData.value!, functionalFilter.value!);
                await processGo(peptidesTable!.value!, peptideToData.value!, functionalFilter.value!);
                await processInterpro(peptidesTable.value!, peptideToData.value!, functionalFilter.value!);

                await ontologyStore.updateEcOntology(Array.from(ecToPeptides.value!.keys()));
                await ontologyStore.updateGoOntology(Array.from(goToPeptides.value!.keys()));
                await ontologyStore.updateIprOntology(Array.from(iprToPeptides.value!.keys()));
                await ontologyStore.updateNcbiOntology(Array.from(lcaTable.value!.counts.keys()));

                processNcbiTree(lcaTable.value!);
            });
            
            status.value = AnalysisStatus.Finished;

            if (disposed) {
                return;
            }

            // The results of the full sample belong to the root of the taxonomy (id 1)
            processScores(peptidesTable.value!, 1);
        } catch (error) {
            status.value = AnalysisStatus.Failed;
            if (error) {
                analysisError.value = (error as any).toString();
            } else {
                analysisError.value = "Unknown error";
            }
        }
    }

    const updateFunctionalFilter = async (newFilter: number, newProbabilityThreshold: number) => {
        filteringStatus.value = AnalysisStatus.Running;

        functionalFilter.value = newFilter;
        functionalProbabilityThreshold.value = newProbabilityThreshold;

        const table = filteredPeptidesTable.value || peptidesTable.value;
        await processEc(table!, peptideToData.value!, functionalFilter.value!);
        await processGo(table!, peptideToData.value!, functionalFilter.value!);
        await processInterpro(table!, peptideToData.value!, functionalFilter.value!);

        filteringStatus.value = AnalysisStatus.Finished;
    }

    // Stops the Peptonizer runs for the functional scores of this analysis, so that they do not block the queue after it has been removed
    const dispose = () => {
        disposed = true;
        cancelScores();
    }

    // The Peptonizer scores are computed in the background, so the other results are shown while they are computed
    const processScores = (table: CountTable<string>, filter: number) => {
        scoredTaxonomicFilter.value = filter;
        processEcScores(ecPeptidesFunctions.value!, table, config.value.equate, intensities.value);
        processGoScores(goPeptidesFunctions.value!, table, config.value.equate, intensities.value,
            Object.values(GoNamespace).map(namespace => (term: string) => ontologyStore.getGoDefinition(term)?.namespace === namespace));
        processIprScores(iprPeptidesFunctions.value!, table, config.value.equate, intensities.value);
    }

    const cancelScores = () => {
        scoredTaxonomicFilter.value = undefined;
        cancelEcScores();
        cancelGoScores();
        cancelIprScores();
    }

    // Computes the Peptonizer scores for the peptides of the current taxonomic filter
    const rerunScores = () => {
        processScores(filteredPeptidesTable.value || peptidesTable.value!, taxonomicFilter.value);
    }

    const updateTaxonomicFilter = async (newFilter: number) => {
        filteringStatus.value = AnalysisStatus.Running;

        const getOwnAndChildrenSequences = async (
            taxonId: number
        ): Promise<string[]> => {
            const sequences: string[] = [];
            const nodes = [ ncbiTreeNodes.value.get(taxonId)! ];

            while (nodes.length > 0) {
                const node = nodes.pop();
                if (node && lcaToPeptides.value!.has(node.id)) {
                    for (const p of lcaToPeptides.value!.get(node?.id)!) {
                        // As often as in the sample
                        for (let i = 0; i < peptidesTable.value!.getOrDefault(p); i++) {
                            sequences.push(p);
                        }
                    }
                }

                if (node?.children) {
                    for (const child of node.children) {
                        nodes.push(child);
                    }
                }
            }

            return sequences;
        }

        taxonomicFilter.value = newFilter;
        // Runs for another filter are stopped. Finished scores are kept and marked as outdated until the user reruns the Peptonizer.
        if (scoresOutdated.value) {
            if (ecScoresLoading.value) cancelEcScores();
            if (goScoresLoading.value) cancelGoScores();
            if (iprScoresLoading.value) cancelIprScores();
        }

        const filteredPeptides = await getOwnAndChildrenSequences(taxonomicFilter.value!);

        await processFilteredPeptides(filteredPeptides, config.value.equate, config.value.filter);

        await processEc(filteredPeptidesTable.value!, peptideToData.value!, functionalFilter.value!);
        await processGo(filteredPeptidesTable.value!, peptideToData.value!, functionalFilter.value!);
        await processInterpro(filteredPeptidesTable.value!, peptideToData.value!, functionalFilter.value!);

        filteringStatus.value = AnalysisStatus.Finished;
    }

    const updateName = (newName: string) => {
        name.value = newName;
    }

    const updateConfig = (newConfig: AnalysisConfig) => {
        config.value = { ...newConfig };
        status.value = AnalysisStatus.Pending;
    }

    const exportStore = (): SingleAnalysisStoreImport => {
        const peptideToDataTransferable = peptideToData.value?.toTransferableState();

        const intensitiesObject: any = {};
        if (intensities.value) {
            for (const [key, value] of intensities.value) {
                intensitiesObject[key] = value;
            }
        }
        const intensitiesString: string = JSON.stringify(intensitiesObject);

        return {
            id: id.value,
            name: name.value,
            rawPeptides: rawPeptides.value,
            config: { ...config.value },
            intensities: intensitiesString,
            taxonomicFilter: taxonomicFilter.value,
            functionalFilter: functionalFilter.value,
            functionalProbabilityThreshold: functionalProbabilityThreshold.value,
            lastAnalysed: lastAnalysed.value,
            databaseVersion: databaseVersion.value,

            peptideToDataTransferable,

            peptonizer: peptonizerStore.exportStore(),
            pathwayPilot: pathwayPilotStore.exportStore()
        }
    }

    const importStore = async () => {
        await analyse(peptideToData.value === undefined);
        await updateTaxonomicFilter(taxonomicFilter.value);
    }

    const setImportedData = (storeImport: SingleAnalysisStoreImport) => {
        status.value = AnalysisStatus.Pending;

        taxonomicFilter.value = storeImport.taxonomicFilter;
        functionalFilter.value = storeImport.functionalFilter;
        functionalProbabilityThreshold.value = storeImport.functionalProbabilityThreshold ?? 0;
        lastAnalysed.value = storeImport.lastAnalysed ? new Date(storeImport.lastAnalysed) : undefined;
        databaseVersion.value = storeImport.databaseVersion;

        if (storeImport.peptideToDataTransferable) {
            peptideToData.value = markRaw(ShareableMap.fromTransferableState<string, PeptideData>(storeImport.peptideToDataTransferable, { serializer: new PeptideDataSerializer() }));
        }

        if (storeImport.peptonizer) {
            peptonizerStore.setImportedData(storeImport.peptonizer);
        }

        if (storeImport.pathwayPilot) {
            pathwayPilotStore.setImportedData(storeImport.pathwayPilot);
        }
    }

    return {
        id,
        name,
        rawPeptides,
        peptides,
        config,
        intensities,
        taxonomicFilter,
        filteredOrganism,
        functionalFilter,
        functionalProbabilityThreshold,
        status,
        filteringStatus,
        databaseVersion,
        lastAnalysedString,
        analysisError,

        peptideToData,
        crapFilteredPeptides,
        peptidesTable,
        peptideTrust,
        ecTable,
        ecTrust,
        ecToPeptides,
        goTable,
        goTrust,
        goToPeptides,
        iprTable,
        iprTrust,
        iprToPeptides,
        ecScores,
        ecScoresLoading,
        ecScoresError,
        goScores,
        goScoresLoading,
        goScoresError,
        iprScores,
        iprScoresLoading,
        iprScoresError,
        scoresOutdated,
        lcaTable,
        lcaToPeptides,
        peptideToLca,
        ncbiTree,
        ncbiTreeNodes,

        ontologyStore,

        peptonizerStore,
        pathwayPilotStore,

        analyse,
        updateName,
        updateConfig,
        updateFunctionalFilter,
        updateTaxonomicFilter,
        dispose,
        rerunScores,
        exportStore,
        importStore,
        setImportedData
    };
})();

export interface SingleAnalysisStoreImport {
    id: string;
    name: string;
    rawPeptides: string;
    config: AnalysisConfig;
    // JSON-serialized version of the intensities map
    intensities: string | undefined;
    taxonomicFilter: number;
    functionalFilter: number;
    // Missing in projects saved before Peptonizer scores for functional annotations were added
    functionalProbabilityThreshold?: number;
    lastAnalysed: Date | undefined;
    databaseVersion: string;
    peptideToDataTransferable: TransferableState | undefined;
    peptonizer: PeptonizerStoreImport | undefined;
    pathwayPilot: PathwayPilotStoreImport | undefined;
}

export const useSingleAnalysisStoreImport = (storeImport: SingleAnalysisStoreImport) => {
    let intensitiesMap: Map<string, number> | undefined;
    if (storeImport.intensities && storeImport.intensities !== "{}") {
        intensitiesMap = new Map<string, number>();
        for (const [key, value] of Object.entries(JSON.parse(storeImport.intensities))) {
            intensitiesMap.set(key, value as number);
        }
    }

    const store = useSingleAnalysisStore(
        storeImport.id,
        storeImport.name,
        storeImport.rawPeptides,
        storeImport.config,
        storeImport.intensities === undefined ? undefined : intensitiesMap
    );

    store.setImportedData(storeImport);

    return store;
}

export type SingleAnalysisStore = ReturnType<typeof useSingleAnalysisStore>;

export default useSingleAnalysisStore;
