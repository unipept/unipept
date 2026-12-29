import * as d3 from "d3";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import GroupComparison, { MIN_FAMILY_PEPTIDES } from "@/logic/processors/comparison/GroupComparison";
import type { AmountChange, AnnotationChange } from "@/logic/processors/comparison/GroupComparison";
import { withPathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { divisionOverSpecies } from "@/logic/processors/taxonomic/SpeciesAmounts";
import { OTHER_RANKS } from "@/logic/processors/taxonomic/RankAmounts";
import type { AmountRank, OtherRank } from "@/logic/processors/taxonomic/RankAmounts";
import { enzymeShares } from "./EnzymeShares";
import type { EnzymeShare } from "./EnzymeShares";
import { microbePathways } from "./MicrobePathways";
import { pathwayMakers } from "./PathwayMakers";
import type { PathwayMakers } from "./PathwayMakers";
import { pathwayReasons } from "./PathwayReasons";
import type { PathwayReasons } from "./PathwayReasons";
import { proteinChanges } from "./ProteinChanges";
import type { AnnotationKind, ProteinChange } from "./ProteinChanges";
import { studyDifferences } from "./SampleDifferences";
import type { StudyDifferences } from "./SampleDifferences";
import type { Study, StudyPeptide } from "./StudyAnalysis";
import { mapRanks, organismRows } from "./StudyParts";

/** The annotations of a family or a species that changes more times than this are not compared. */
const MAX_FAMILY_CHANGE = 5;

export interface StudyComparisonInput {
    study: Study;
    /** The places of the samples of both groups in the study. */
    first: number[];
    second: number[];
    /** Without them, the comparison has no pathways. */
    pathways?: EnzymePathways;
}

export interface StudyComparison {
    /** The changes of the microbes, as a share of all microbes. Empty when a sample has no microbes. */
    species: AmountChange<NcbiId>[];
    families: AmountChange<NcbiId>[];
    /** How much a family changes next to the family in the middle, or next to the other one of two families. */
    familiesNextToMiddle: AmountChange<NcbiId>[];
    /** The same for the other ranks. Every rank is a list of tests of its own. */
    otherRanks: Record<OtherRank, { changes: AmountChange<NcbiId>[], nextToMiddle: AmountChange<NcbiId>[] }>;
    /** The changes of the microbes, animals and plants, as a share of the whole sample. */
    organisms: Record<AmountRank, AmountChange<NcbiId>[]>;
    /** How much the annotations of the microbes change, compared with the family that has them. */
    annotations: Record<AnnotationKind, AnnotationChange[]>;
    /** The families that change too much themselves to compare their annotations, the one with the most protein first. */
    familiesLeftOut: { family: NcbiId, change: number }[];
    /** The annotations that change clearly, with those of the same proteins together. */
    proteins: ProteinChange[];
    /** Why the pathways of all microbes together change. */
    pathways: PathwayReasons;
    /** Who makes the pathways. Not there when a sample has no microbes. */
    makers?: PathwayMakers;
    /** The enzymes of all microbes together. */
    enzymes: EnzymeShare[];
    /** How alike the samples are, given their microbes. */
    differences: StudyDifferences;
}

export function compareStudy({ study, first, second, pathways = new Map() }: StudyComparisonInput): StudyComparison {
    const ofMicrobes = [...first, ...second].every(sample => study.microbes[sample] > 0)
        ? new GroupComparison(study.microbes, first, second)
        : undefined;
    const microbes = (rows: Map<NcbiId, Float64Array>) => [...rows].filter(([id]) => !study.animalsAndPlants.has(id));
    const species = microbes(study.species);
    const families = microbes(study.families);

    const comparison = new GroupComparison(study.totals, first, second);

    const peptides = withPathways(
        study.peptides.filter(({ family }) => family !== 0 && !study.animalsAndPlants.has(family)), pathways
    );
    const isSeen = ({ amounts }: StudyPeptide) => [...first, ...second].some(sample => amounts[sample] > 0);
    const sizes = d3.rollup(peptides.filter(isSeen), members => members.length, ({ family }) => family);
    const familiesLeftOut = (ofMicrobes ?? comparison).changesOfMoreThan(MAX_FAMILY_CHANGE, families)
        .filter(({ key }) => (sizes.get(key) ?? 0) >= MIN_FAMILY_PEPTIDES)
        .map(({ key, change }) => ({ family: key, change }));
    const leftOut = new Set(familiesLeftOut.map(({ family }) => family));
    const speciesLeftOut = ofMicrobes?.changesOfMoreThan(MAX_FAMILY_CHANGE, species) ?? [];
    const comparedPeptides = peptides.filter(({ family }) => !leftOut.has(family));
    const beyondFamily = (kind: AnnotationKind) => comparison.beyondFamily(comparedPeptides.map(peptide => ({
        ...peptide,
        annotations: peptide.annotations.filter(annotation => annotation.startsWith(`${kind}:`))
    })));
    const annotations = {
        EC: beyondFamily("EC"), GO: beyondFamily("GO"), IPR: beyondFamily("IPR"), KEGG: beyondFamily("KEGG")
    };
    const amountsPerSpecies = divisionOverSpecies(study.peptides);
    const community = microbePathways({ study, pathways, first, second, amountsPerSpecies });
    return {
        species: ofMicrobes?.changes(species) ?? [],
        families: ofMicrobes?.changes(families) ?? [],
        familiesNextToMiddle: ofMicrobes?.changesNextToMiddle(families) ?? [],
        otherRanks: Object.fromEntries(OTHER_RANKS.map(rank => [rank, {
            changes: ofMicrobes?.changes(study.otherRanks[rank]) ?? [],
            nextToMiddle: ofMicrobes?.changesNextToMiddle(study.otherRanks[rank]) ?? []
        }])) as StudyComparison["otherRanks"],
        organisms: mapRanks(organismRows(study), rows => comparison.changes(rows)),
        annotations,
        familiesLeftOut,
        proteins: proteinChanges({ peptides, changes: annotations, first, second, pathways, amountsPerSpecies }),
        pathways: community
            ? pathwayReasons(community, first, second, new Set([...leftOut, ...speciesLeftOut.map(({ key }) => key)]))
            : { tested: 0, reasons: [] },
        makers: community && pathwayMakers(community, study.higherTaxa),
        enzymes: community ? enzymeShares({ community, changes: annotations.EC, peptides, first, second }) : [],
        differences: community ? studyDifferences(community, first, second) : {}
    };
}
