import { computed, ref } from "vue";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import { shownTaxa } from "@/composables/study/useStudyTaxa";
import type useStudyTaxa from "@/composables/study/useStudyTaxa";
import type { TaxonRank } from "@/logic/processors/taxonomic/RankAmounts";
import useStudyStore from "@/store/StudyStore";

/**
 * The microbes at the rank that the user chooses, the largest one first. The names of a genus, order, class or phylum
 * are only looked up when the user chooses that rank.
 */
export default function useTaxaOfRank({ species, families }: ReturnType<typeof useStudyTaxa>) {
    const study = useStudyStore();

    const chosen = ref<TaxonRank>();
    /** The species, or the families when no species is known, until the user chooses. */
    const rank = computed({
        get: () => chosen.value ?? (species.value.length > 0 ? "species" : "family"),
        set: value => chosen.value = value
    });

    const parts = computed(() =>
        rank.value === "species" || rank.value === "family" ? [] : study.parts?.otherRanks[rank.value] ?? []);
    const names = useTaxonNames(() => parts.value.map(({ id }) => id));

    const taxa = computed((): ShownTaxon[] => {
        if (rank.value === "species") {
            return species.value;
        }
        return rank.value === "family"
            ? families.value
            : shownTaxa(rank.value, parts.value, study.comparison?.otherRanks[rank.value] ?? {}, names.nameOf);
    });
    /** The number of microbes at the rank with the most of them. */
    const mostTaxa = computed(() =>
        Math.max(...[species.value, families.value, ...Object.values(study.parts?.otherRanks ?? {})].map(all => all.length)));

    return { rank, taxa, mostTaxa, isLoading: names.isLoading };
}
