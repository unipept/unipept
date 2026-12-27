import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { UNKNOWN } from "@/logic/ontology/taxonomic/TaxonRanks";
import type PeptideDataResponse from "@/logic/ontology/peptides/PeptideDataResponse";
import type { TaxaAnnotations } from "@/logic/ontology/peptides/PeptideDataResponse";

/** The share of the votes that an annotation needs, by the prefix of its code. */
const MIN_VOTES = { EC: 0.05, GO: 0.1, IPR: 0.1 };
type AnnotationKind = keyof typeof MIN_VOTES;

/** The share of the proteins with annotations of the same kind that an annotation of a near miss needs. */
const MIN_PROTEINS = 0.25;
/** The vote of a taxon without a weight, so that a peptide with only such taxa still gets its annotations. */
const SMALLEST_VOTE = 1e-12;
/** Room for rounding when a share is compared with its minimum. */
const ROUNDING = 1e-9;

/**
 * Decides which annotations a peptide has, by a vote of the species that it matches. The weight of a species is how
 * much of all samples together it explains: every peptide has one vote, divided over its species. So the number of
 * proteins or strains of a species in UniProtKB does not matter.
 */
export default class AnnotationVote {
    /** The index is the id of the species. */
    private readonly weights: Float64Array;

    /**
     * Give every peptide once, also when it is in several samples, as the taxa of the proteins that it matches. Leave
     * out the near misses, see nearMissAnnotations.
     */
    constructor(
        private readonly ranks: TaxonRanks,
        peptides: NcbiId[][]
    ) {
        this.weights = speciesWeights(ranks.species, peptides);
    }

    /**
     * The EC numbers, GO terms and InterPro entries of a peptide. A species has an annotation when one of its proteins
     * has it. All species vote on the EC numbers, because one without an EC number is often no enzyme. A species
     * without a GO term is not annotated yet, so it does not vote on the GO terms. The same holds for InterPro entries.
     */
    public annotationsOf({ fa, taxa_fa }: Required<Pick<PeptideDataResponse, "fa" | "taxa_fa">>): string[] {
        const codes = Object.keys(fa.data);
        const kinds = codes.map(kindOf);
        // Most species share their list of annotations with many others, so the votes are added up per list first
        const votesOfList = new Map<number[], number>();
        for (const [voter, lists] of this.annotationsPerVoter(taxa_fa)) {
            const annotations = lists.length === 1 ? lists[0] : [...new Set(lists.flat())];
            const vote = this.weights[voter] || SMALLEST_VOTE;
            votesOfList.set(annotations, (votesOfList.get(annotations) ?? 0) + vote);
        }

        const votes = new Float64Array(codes.length);
        const votesOnKind = { EC: 0, GO: 0, IPR: 0 };
        for (const [annotations, vote] of votesOfList) {
            for (const annotation of annotations) {
                votes[annotation] += vote;
            }
            for (const kind of new Set<AnnotationKind>(["EC", ...annotations.map(annotation => kinds[annotation])])) {
                votesOnKind[kind] += vote;
            }
        }

        return codes.filter((_, i) => votes[i] / votesOnKind[kinds[i]] >= MIN_VOTES[kinds[i]] - ROUNDING);
    }

    /** The lists of annotations of every species, one or more. A taxon without a species stands for itself. */
    private annotationsPerVoter(taxaAnnotations: TaxaAnnotations[]): Map<NcbiId, number[][]> {
        const perVoter = new Map<NcbiId, number[][]>();
        for (const { taxa, annotations } of taxaAnnotations) {
            for (const taxon of taxa) {
                const species = this.ranks.species[taxon] ?? UNKNOWN;
                if (species === UNKNOWN) {
                    continue;
                }
                const voter = species || taxon;
                const lists = perVoter.get(voter);
                if (!lists) {
                    perVoter.set(voter, [annotations]);
                } else if (lists.at(-1) !== annotations) {
                    lists.push(annotations);
                }
            }
        }
        return perVoter;
    }
}

/** The annotations of a near miss: a peptide that matches proteins only when one amino acid is replaced. */
export function nearMissAnnotations({ fa }: Pick<PeptideDataResponse, "fa">): string[] {
    return Object.keys(fa.data).filter(code => fa.data[code] >= MIN_PROTEINS * fa.counts[kindOf(code)]);
}

function speciesWeights(species: Int32Array, peptides: NcbiId[][]): Float64Array {
    const weights = new Float64Array(species.length);
    for (const taxa of peptides) {
        const ofPeptide = new Set(taxa.map(taxon => species[taxon]).filter(id => id > 0));
        for (const id of ofPeptide) {
            weights[id] += 1 / ofPeptide.size;
        }
    }
    return weights;
}

function kindOf(code: string): AnnotationKind {
    return code.slice(0, code.indexOf(":")) as AnnotationKind;
}
