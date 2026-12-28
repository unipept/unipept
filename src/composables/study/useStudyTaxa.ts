import { computed } from "vue";
import { taxonColor } from "@/components/analysis/study/taxonColors";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import { largestClearChanges } from "@/logic/processors/study/StudyParts";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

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
    const species = computed((): ShownSpecies[] => (study.parts?.species ?? []).map((part, i) => {
        const family = names.familyOf(part.id);
        return {
            ...part,
            kind: "species",
            name: names.nameOf(part.id),
            color: taxonColor(i),
            change: study.comparison?.species.find(({ key }) => key === part.id),
            family,
            familyName: family ? names.nameOf(family) : "",
            ownPeptides: study.study!.ownPeptides.get(part.id) ?? 0
        };
    }));
    const families = computed((): ShownFamily[] => (study.parts?.families ?? []).map(part => ({
        ...part,
        kind: "family",
        name: names.nameOf(part.id),
        change: study.comparison?.families.find(({ key }) => key === part.id),
        nextToMiddle: study.comparison?.familiesNextToMiddle.find(({ key }) => key === part.id)
    })));
    const countText = computed(() => {
        const ofSpecies = species.value.length > 0 ? plural(species.value.length, "species", "species") : "No species";
        return `${ofSpecies} and ${plural(families.value.length, "family", "families")}.`;
    });

    /** The clear changes with the largest gain and loss: of species, or of families when no species is known. */
    const largest = computed((): { growth?: ShownSpecies | ShownFamily, loss?: ShownSpecies | ShownFamily } =>
        species.value.length > 0 ? largestClearChanges(species.value) : largestClearChanges(families.value));
    const growth = computed(() => largest.value.growth);
    const loss = computed(() => largest.value.loss);

    return { ...names, species, families, countText, growth, loss };
}
