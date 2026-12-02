import Pept2protResponse from "@/logic/communicators/unipept/protein/Pept2protResponse";
import NetworkUtils from "@/logic/communicators/NetworkUtils";

export default class Pept2protCommunicator {
    public static readonly PEPT2PROT_ENDPOINT = "/api/v2/pept2prot";

    private static inProgress: Promise<Pept2protResponse[]> | undefined;

    constructor(
        private readonly apiBaseUrl: string
    ) {}

    public async getResponses(
        peptide: string,
        equateIl: boolean,
        tryptic = false
    ): Promise<Pept2protResponse[]> {
        while (Pept2protCommunicator.inProgress) {
            // An error of the previous request is reported to its own caller, not to the requests that wait for it
            await Pept2protCommunicator.inProgress.catch(() => undefined);
        }

        Pept2protCommunicator.inProgress = this.doProcess(peptide, equateIl, tryptic);

        let result: Pept2protResponse[];

        try {
            result = await Pept2protCommunicator.inProgress;
        } finally {
            Pept2protCommunicator.inProgress = undefined;
        }

        return result;
    }

    private async doProcess(peptide: string, equateIl: boolean, tryptic: boolean): Promise<Pept2protResponse[]> {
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
