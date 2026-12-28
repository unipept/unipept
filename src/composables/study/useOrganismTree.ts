import { computed } from "vue";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import { organismTree, TREE_RANKS } from "@/logic/processors/study/OrganismTree";
import useStudyStore from "@/store/StudyStore";

/** All organisms of both groups in one tree, from the domains to the species. It is not there while the names are not. */
export default function useOrganismTree() {
    const study = useStudyStore();

    const names = useTaxonNames(() =>
        TREE_RANKS.flatMap(rank => study.parts?.organisms[rank].map(({ id }) => id) ?? []));

    return computed(() => {
        const { parts, comparison } = study;
        return parts && !names.isLoading.value
            ? organismTree(
                rank => ({ parts: parts.organisms[rank], changes: comparison?.organisms[rank] }),
                names.taxonAt,
                names.nameOf
            )
            : undefined;
    });
}
