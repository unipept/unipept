<template>
    <chosen-card
        :kind="taxon.kind"
        :name="taxon.name"
        :shares="taxon"
        :change="taxon.change"
        :tests="tests"
        label="Chosen species or family"
    >
        <p v-if="taxon.kind === 'species'">
            <template v-if="taxon.familyName">Family {{ taxon.familyName }}.</template>
            {{ plural(taxon.ownPeptides, "peptide matches", "peptides match") }} only this species.
            What it can be: {{ identityText(taxon.ownPeptides).toLowerCase() }}.
        </p>
        <div v-else-if="members.length > 0">
            <h3>Its species</h3>
            <share-list
                :items="members"
                rest="smaller ones"
            />
        </div>
        <p v-else>We see this family, but not which of its species there are.</p>
        <slot />
    </chosen-card>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChosenCard from "@/components/analysis/study/ChosenCard.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import { identityText } from "@/logic/processors/study/ChangeWords";
import { plural } from "@/logic/utils/Formatting";

/** More about the species or family that the user chose. A page can add more to it. */
const props = defineProps<{
    taxon: ShownSpecies | ShownFamily;
    /** All species, the largest one first. */
    species: ShownSpecies[];
    /** What was tested together with it, for example "4 species". */
    tests: string;
}>();

const members = computed(() => props.species
    .filter(({ family }) => family === props.taxon.id)
    .map(one => ({ ...one, isSpecies: true })));
</script>
