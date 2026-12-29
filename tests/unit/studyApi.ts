import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import study from "../fixtures/study.json";
import { mockFetch } from "./fetchMock";

/**
 * The made-up study of tests/fixtures/study.json: 247 peptides in two groups of three samples, with the answers that
 * another implementation of the same rules gives. The second group has more of the family 186803, and more of the
 * enzyme EC:1.1.1.1 of the family 815.
 */
export const madeUpStudy = study;

export const STUDY_API = "https://api.example.org";

/** For each sample of the study the amount of every peptide. */
export const studySamples = () => study.peptides[0].amounts.map((_, sample) => new Map(
    [...study.peptides, ...study.nearMisses]
        .filter(peptide => peptide.amounts[sample] > 0)
        .map(peptide => [peptide.sequence, peptide.amounts[sample]])
));

const noAnnotations = { counts: { all: 1, EC: 0, GO: 0, IPR: 0 }, data: {} };

/** The peptide as the API gives it, with its annotations per taxon. */
const matchOf = ({ sequence, matches }: { sequence: string, matches: number[][] }) => {
    const codes = [...new Set(matches.flatMap(([, annotations]) => study.annotations[annotations]))].sort();
    return {
        sequence,
        crap_filtered: false,
        fa: { ...noAnnotations, data: Object.fromEntries(codes.map(code => [code, 1])) },
        taxa_fa: matches.map(([taxon, annotations]) => ({
            taxa: [taxon], annotations: study.annotations[annotations].map(code => codes.indexOf(code))
        }))
    };
};

interface Body { peptides: string[], one_substitution?: boolean, filter?: unknown }

/**
 * An API that knows the made-up study. The changes are merged into its answers for the peptides with that sequence, and
 * the ranks into those of the taxon with that id. With a filter it finds only the peptides that are not in
 * outsideFilter.
 */
export function mockStudyApi(
    changes: Record<string, object> = {},
    outsideFilter: string[] = [],
    ranks: Record<number, object> = {}
) {
    const nearMisses = study.nearMisses.map(({ sequence, taxa }) =>
        ({ sequence, taxa, crap_filtered: false, fa: noAnnotations }));
    return mockFetch([
        { url: `${STUDY_API}/private_api/metadata`, response: { db_version: "2026.04" } },
        {
            method: "POST",
            url: `${STUDY_API}/private_api/taxa`,
            response: ({ taxids }: { taxids: number[] }) => study.taxa
                .filter(taxon => taxids.includes(taxon.id))
                .map(taxon => ({
                    id: taxon.id,
                    lineage: Object.values(NcbiRank).map(rank => ({ ...taxon, ...ranks[taxon.id] } as Record<string, number>)[rank] ?? null)
                }))
        },
        {
            method: "POST",
            url: `${STUDY_API}/mpa/pept2data`,
            response: ({ peptides, one_substitution, filter }: Body) => ({
                peptides: (one_substitution ? nearMisses : study.peptides.map(matchOf))
                    .filter(({ sequence }) => peptides.includes(sequence))
                    .filter(({ sequence }) => !filter || !outsideFilter.includes(sequence))
                    .map(answer => ({ ...answer, ...changes[answer.sequence] }))
            })
        }
    ]);
}
