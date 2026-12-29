import { computed } from "vue";
import { taxonColor } from "@/components/analysis/study/taxonColors";
import type { ShownFamily, ShownSpecies, ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { largestClearChanges } from "@/logic/processors/study/StudyParts";
import type { TaxonPart } from "@/logic/processors/study/StudyParts";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";
import useStudyStore from "@/store/StudyStore";

const perTaxon = (changes: AmountChange<NcbiId>[] = []) => new Map(changes.map(change => [change.key, change]));

/** The taxa of a rank above the species, with their names, their colours and how they change. */
export const shownTaxa = <K extends TaxonRank>(
    kind: K,
    parts: TaxonPart[],
    { changes, nextToMiddle }: { changes?: AmountChange<NcbiId>[], nextToMiddle?: AmountChange<NcbiId>[] },
    nameOf: (id: NcbiId) => string
): (ShownTaxon & { kind: K })[] => {
    const [changeOf, middleOf] = [perTaxon(changes), perTaxon(nextToMiddle)];
    return parts.map((part, i) => ({
        ...part,
        kind,
        name: nameOf(part.id),
        color: taxonColor(i),
        change: changeOf.get(part.id),
        nextToMiddle: middleOf.get(part.id)
    }));
};

/** The microbes in the samples of both groups, with their names and with how they change. */
export default function useStudyTaxa() {
    const study = useStudyStore();

    const names = useTaxonNames(() => {
        if (!study.parts) {
            return [];
        }
        const { species, families, animalsAndPlants } = study.parts;
        return [...species, ...families, ...animalsAndPlants.species, ...animalsAndPlants.families].map(({ id }) => id);
    });

    /** The largest one first. */
    const species = computed((): ShownSpecies[] => {
        const changeOf = perTaxon(study.comparison?.species);
        return (study.parts?.species ?? []).map((part, i) => {
            const family = names.taxonAt(part.id, NcbiRank.Family);
            return {
                ...part,
                kind: "species",
                name: names.nameOf(part.id),
                color: taxonColor(i),
                change: changeOf.get(part.id),
                family,
                familyName: family ? names.nameOf(family) : "",
                ownPeptides: study.study!.ownPeptides.get(part.id) ?? 0
            };
        });
    });
    const families = computed((): ShownFamily[] => shownTaxa(
        "family",
        study.parts?.families ?? [],
        { changes: study.comparison?.families, nextToMiddle: study.comparison?.familiesNextToMiddle },
        names.nameOf
    ));
    /** The species of a genus or a family, and the families of an order, a class or a phylum. */
    const partsOf = ({ id, kind }: ShownTaxon): ShownTaxon[] => {
        if (kind === "species") {
            return [];
        }
        return (kind === "genus" || kind === "family" ? species.value : families.value)
            .filter(part => names.taxonAt(part.id, kind as NcbiRank) === id);
    };
    /** The clear changes with the largest gain and loss: of species, or of families when no species is known. */
    const largest = computed((): { growth?: ShownSpecies | ShownFamily, loss?: ShownSpecies | ShownFamily } =>
        species.value.length > 0 ? largestClearChanges(species.value) : largestClearChanges(families.value));
    const growth = computed(() => largest.value.growth);
    const loss = computed(() => largest.value.loss);

    return { ...names, species, families, partsOf, growth, loss };
}
