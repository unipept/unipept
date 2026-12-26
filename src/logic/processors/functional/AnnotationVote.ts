import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type TaxonRanks from "@/logic/ontology/taxonomic/TaxonRanks";
import { UNKNOWN } from "@/logic/ontology/taxonomic/TaxonRanks";
import type PeptideDataResponse from "@/logic/ontology/peptides/PeptideDataResponse";
import type { TaxaAnnotations } from "@/logic/ontology/peptides/PeptideDataResponse";

/** The kinds have the names of the prefixes in the codes of the annotations. */
enum AnnotationKind { EC, GO, IPR }

/** The share of the votes that an annotation needs. */
const MIN_VOTES = { [AnnotationKind.EC]: 0.05, [AnnotationKind.GO]: 0.1, [AnnotationKind.IPR]: 0.1 };
/** The share of the proteins that an annotation needs when the peptide is a near miss. */
const MIN_PROTEINS = 0.25;
/** The vote of a taxon without a weight, so that a peptide with only such taxa still gets its annotations. */
const SMALLEST_VOTE = 1e-6;
/** Room for rounding when a share is compared with its minimum. */
const ROUNDING = 1e-9;

/**
 * Decides which annotations a peptide has, by a vote of the species that it matches. The weight of a species is how much
 * of all samples together it explains: every peptide has one vote, divided over its species. So the number of proteins or
 * strains of a species in UniProtKB does not matter.
 */
export default class AnnotationVote {
    /** The index is the id of the species. */
    private readonly weights: Float64Array;

    /**
     * Give every peptide once, also when it is in several samples, as the taxa of the proteins that it matches. Leave out
     * the near misses.
     */
    constructor(
        private readonly ranks: TaxonRanks,
        peptides: ArrayLike<NcbiId>[]
    ) {
        this.weights = speciesWeights(ranks.species, peptides);
    }

    /**
     * The EC numbers, GO terms and InterPro entries of a peptide. A species has an annotation when one of its proteins
     * has it. All species vote on the EC numbers, because one without an EC number is often no enzyme. A species without
     * a GO term is not annotated yet, so it does not vote on the GO terms. The same holds for InterPro entries.
     */
    public annotationsOf({ fa, taxa_fa }: Required<Pick<PeptideDataResponse, "fa" | "taxa_fa">>): string[] {
        const codes = Object.keys(fa.data);
        const kinds = codes.map(code => AnnotationKind[prefixOf(code)]);
        // Most species have one list of annotations, which they share with others
        const votesOfList = new Map<number[], number>();
        for (const [voter, lists] of this.annotationsPerVoter(taxa_fa)) {
            const annotations = lists.length === 1 ? lists[0] : [...new Set(lists.flat())];
            const vote = this.weights[voter] + SMALLEST_VOTE;
            votesOfList.set(annotations, (votesOfList.get(annotations) ?? 0) + vote);
        }

        const votes = new Float64Array(codes.length);
        const votesOnKind = [0, 0, 0];
        for (const [annotations, vote] of votesOfList) {
            for (const annotation of annotations) {
                votes[annotation] += vote;
            }
            for (const kind of new Set([AnnotationKind.EC, ...annotations.map(annotation => kinds[annotation])])) {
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
    return Object.keys(fa.data).filter(code => fa.data[code] >= MIN_PROTEINS * fa.counts[prefixOf(code)]);
}

function speciesWeights(species: Int32Array, peptides: ArrayLike<NcbiId>[]): Float64Array {
    const weights = new Float64Array(species.length);
    for (const taxa of peptides) {
        const ofPeptide = new Set<NcbiId>();
        for (let i = 0; i < taxa.length; i++) {
            const id = species[taxa[i]];
            if (id > 0) {
                ofPeptide.add(id);
            }
        }
        for (const id of ofPeptide) {
            weights[id] += 1 / ofPeptide.size;
        }
    }
    return weights;
}

function prefixOf(code: string): keyof typeof AnnotationKind {
    return code.slice(0, code.indexOf(":")) as keyof typeof AnnotationKind;
}
