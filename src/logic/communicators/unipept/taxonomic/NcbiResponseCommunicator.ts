import NcbiResponse from "./NcbiResponse";
import NetworkUtils from "@/logic/communicators/NetworkUtils";
import { once } from "@/logic/communicators/Patience";
import {NcbiId} from "@/logic/ontology/taxonomic/Ncbi";
import {createCacheIdb} from "lru-cache-idb";
import {fetchDatabaseVersion} from "@/logic/communicators/unipept/DatabaseVersion";

export default class NcbiResponseCommunicator {
    public static readonly NCBI_ENDPOINT: string = "/private_api/taxa";
    public static readonly NCBI_COUNT_ENDPOINT: string = "/private_api/taxa/count";
    public static readonly NCBI_FILTER_ENDPOINT: string = "/private_api/taxa/filter";

    private static inProgress: Promise<NcbiResponse[]> | undefined;
    private static lruCache = createCacheIdb<NcbiResponse>({ maxItems: 100000, databaseName: "taxonomic_lru_cache" });

    constructor(
        private readonly apiBaseUrl: string,
        private readonly batchSize: number,
        private readonly send = once
    ) {}

    /** @param onProgress gets the number of taxa that are done: first those in the cache, then after every request */
    public async getResponses(
        codes: NcbiId[],
        onProgress?: (done: number) => void
    ): Promise<NcbiResponse[]> {
        while (NcbiResponseCommunicator.inProgress) {
            // An error of the previous request is reported to its own caller, not to the requests that wait for it
            await NcbiResponseCommunicator.inProgress.catch(() => undefined);
        }

        NcbiResponseCommunicator.inProgress = this.doProcess(codes, onProgress);
        let result: NcbiResponse[];

        try {
            result = await NcbiResponseCommunicator.inProgress;
        } finally {
            NcbiResponseCommunicator.inProgress = undefined;
        }

        return result;
    }

    /**
    * Returns the amount of NCBI taxa that are known to the Unipept API. An optional filter
    * string can be given that allows the database to be filtered by all taxa that contain a specific text in their
    * name.
    *
    * @param filter A portion of text that should be present in the name of all taxa that are returned by this
    * function.
    * */
    public async getNcbiCount(
        filter = ""
    ): Promise<number> {
        const requestBody = JSON.stringify({
            filter
        });

        const res = await NetworkUtils.postJSON(
            this.apiBaseUrl + NcbiResponseCommunicator.NCBI_COUNT_ENDPOINT,
            requestBody
        );

        return res["count"];
    }

    /**
     * Returns a slice of all NCBI id's from the Unipept API starting from row number start (inclusive) and ending at
     * end (exclusive). Note that if a specific name filter is given, only taxa that contain this text as portion of
     * their name will be returned.
     *
     * @param start First NCBI id that should be included in the result (inclusive).
     * @param end First NCBI id that should not be included in the result (exclusive).
     * @param filter Only rows for which either the id, the name or rank contain a portion of this filter are returned.
     * @param sortBy Which taxon property should be used to sort the table?
     * @param sortDescending Sort according to ascending or descending values in the selected column?
     */
    public async getNcbiRange(
        start: number,
        end: number,
        filter = "",
        sortBy: "id" | "name" | "rank" = "id",
        sortDescending = false,
    ): Promise<NcbiId[]> {
        const requestBody = JSON.stringify({
            filter,
            start,
            end,
            sort_by: sortBy,
            sort_descending: sortDescending
        });

        return await NetworkUtils.postJSON(
            this.apiBaseUrl + NcbiResponseCommunicator.NCBI_FILTER_ENDPOINT,
            requestBody
        );
    }

    private async doProcess(
        codes: NcbiId[],
        onProgress?: (done: number) => void
    ): Promise<NcbiResponse[]> {
        const responses: NcbiResponse[] = [];

        const uniprotVersion = await fetchDatabaseVersion(this.apiBaseUrl, this.send);

        const cacheKey = (code: NcbiId) => `${uniprotVersion}__${this.apiBaseUrl}__ncbi__${code}`;
        const cached = await NcbiResponseCommunicator.lruCache.getAll(codes.map(cacheKey));

        const codesToProcess: NcbiId[] = [];
        for (const code of codes) {
            const response = cached.get(cacheKey(code));
            if (response) {
                responses.push(response);
            } else {
                codesToProcess.push(code);
            }
        }

        if (responses.length > 0) {
            onProgress?.(responses.length);
        }

        for (let i = 0; i < codesToProcess.length; i += this.batchSize) {
            const data = JSON.stringify({
                taxids: codesToProcess.slice(i, i + this.batchSize)
            });

            const res = await this.send(signal => NetworkUtils.postJSON(
                this.apiBaseUrl + NcbiResponseCommunicator.NCBI_ENDPOINT,
                data,
                signal
            ));

            await NcbiResponseCommunicator.lruCache.setAll(new Map(res.map((r: NcbiResponse) => [cacheKey(r.id), r])));
            responses.push(...res);
            // The API gives no response for a taxon that it does not know
            onProgress?.(codes.length - Math.max(0, codesToProcess.length - i - this.batchSize));
        }

        return responses;
    }
}
