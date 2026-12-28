import { computed } from "vue";
import type { ShownTaxon, TaxonRank } from "@/components/analysis/study/who/ShownTaxon";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import { shownTaxa } from "@/composables/study/useStudyTaxa";
import type useStudyTaxa from "@/composables/study/useStudyTaxa";
import useStudyStore from "@/store/StudyStore";

/**
 * The microbes at the rank that the user chose, the largest one first. The names of a genus, order, class or phylum are
 * only looked up when the user chooses that rank.
 */
export default function useTaxaOfRank(
    rank: () => TaxonRank, { species, families }: ReturnType<typeof useStudyTaxa>
) {
    const study = useStudyStore();

    const parts = computed(() => {
        const chosen = rank();
        return chosen === "species" || chosen === "family" ? [] : study.parts?.otherRanks[chosen] ?? [];
    });
    const names = useTaxonNames(() => parts.value.map(({ id }) => id));

    const taxa = computed((): ShownTaxon[] => {
        const chosen = rank();
        if (chosen === "species") {
            return species.value;
        }
        return chosen === "family"
            ? families.value
            : shownTaxa(chosen, parts.value, study.comparison?.otherRanks[chosen] ?? {}, names.nameOf);
    });
    return { taxa, isLoading: names.isLoading };
}
