import { UNIPROT_ID } from "@/store/CustomFilterStore";

export interface AnalysisConfig {
    equate: boolean;
    filter: boolean;
    useCrap: boolean;
    tryptic?: boolean;
    database: string;
}

/** The settings of a new sample. Copy them before you change them. */
export const DEFAULT_ANALYSIS_CONFIG: Readonly<AnalysisConfig> = {
    equate: true,
    filter: false,
    useCrap: false,
    database: UNIPROT_ID
};
