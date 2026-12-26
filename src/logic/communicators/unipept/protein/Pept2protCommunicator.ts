import Pept2protResponse from "@/logic/communicators/unipept/protein/Pept2protResponse";
import NetworkUtils from "@/logic/communicators/NetworkUtils";

export default class Pept2protCommunicator {
    public static readonly PEPT2PROT_ENDPOINT = "/api/v2/pept2prot";

    constructor(
        private readonly apiBaseUrl: string
    ) {}

    public async getResponses(
        peptide: string,
        equateIl: boolean,
        tryptic: boolean
    ): Promise<Pept2protResponse[]> {
        const data = JSON.stringify({
            input: [peptide],
            equate_il: equateIl,
            tryptic,
            extra: true
        });

        return await NetworkUtils.postJSON(
            this.apiBaseUrl + Pept2protCommunicator.PEPT2PROT_ENDPOINT,
            data
        );
    }
}
