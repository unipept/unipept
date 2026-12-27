import NetworkUtils from "@/logic/communicators/NetworkUtils";
import type PeptideDataResponse from "@/logic/ontology/peptides/PeptideDataResponse";

export type Pept2dataFilter = { taxa: number[] } | { proteomes: string[] } | { proteins: string[] };

/** The settings of a request, with the names that the API gives them. */
export interface Pept2dataSettings {
    equate_il: boolean;
    tryptic: boolean;
    /** The number of matches after which the search for a peptide stops. */
    cutoff?: number;
    report_taxa?: boolean;
    /** Tells which taxa have which annotations. */
    report_taxa_fa?: boolean;
    /**
     * Matches the peptides with exactly one amino acid replaced, instead of as they are. Peptides of fewer than 13
     * amino acids get no response.
     */
    one_substitution?: boolean;
    /** Only the proteins of these taxa or proteomes, or these proteins, count as a match. */
    filter?: Pept2dataFilter;
}

export type Pept2dataResponse = PeptideDataResponse & { sequence: string };

export default class Pept2dataCommunicator {
    public static readonly PEPT2DATA_ENDPOINT = "/mpa/pept2data";

    constructor(
        private readonly apiBaseUrl: string,
        private readonly batchSize = 500,
        private readonly parallelRequests = 5
    ) {}

    /**
     * Looks up the peptides in batches, and calls onResponse for every peptide with a match, as soon as its batch is
     * there.
     */
    public async process(
        peptides: string[],
        settings: Pept2dataSettings,
        onResponse: (response: Pept2dataResponse) => void
    ): Promise<void> {
        const requests: (() => Promise<void>)[] = [];
        for (let i = 0; i < peptides.length; i += this.batchSize) {
            requests.push(async () => {
                const response = await NetworkUtils.postJSON(
                    this.apiBaseUrl + Pept2dataCommunicator.PEPT2DATA_ENDPOINT,
                    JSON.stringify({ peptides: peptides.slice(i, i + this.batchSize), ...settings })
                );
                response.peptides.forEach(onResponse);
            });
        }

        await runParallel(requests, this.parallelRequests);
    }
}

async function runParallel(tasks: (() => Promise<void>)[], limit: number) {
    const results = [];
    const executing: Promise<void>[] = [];
    for (const task of tasks) {
        const p = task().then(() => {
            executing.splice(executing.indexOf(p), 1);
        });
        results.push(p);
        executing.push(p);
        if (executing.length >= limit) {
            await Promise.race(executing);
        }
    }
    return Promise.all(results);
}
