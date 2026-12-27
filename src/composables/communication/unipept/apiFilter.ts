import type { Pept2dataFilter } from "@/logic/communicators/unipept/peptide/Pept2dataCommunicator";
import { type Filter, FilterType } from "@/store/CustomFilterStore";

/** The filter of the user in the form of the API. It is undefined for all of UniProtKB. */
export function apiFilter(filter: Filter | undefined): Pept2dataFilter | undefined {
    switch (filter?.filter) {
        case FilterType.Taxon: return { taxa: filter.data as number[] };
        case FilterType.Proteome: return { proteomes: filter.data as string[] };
        case FilterType.Protein: return { proteins: filter.data as string[] };
        default: return undefined;
    }
}
