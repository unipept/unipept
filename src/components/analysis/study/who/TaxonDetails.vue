<template>
    <detail-columns>
        <sample-details :shares="taxon">
            <p>Part of all microbes.</p>
        </sample-details>
        <div v-if="isSpecies(taxon)">
            <h3>How do we know?</h3>
            <p>
                {{ plural(taxon.ownPeptides, "peptide matches", "peptides match") }} only this species. What it can be:
                {{ identityText(taxon.ownPeptides).toLowerCase() }}.
            </p>
        </div>
        <div v-else-if="members.length > 0">
            <h3>Its {{ membersName }}</h3>
            <share-list
                :items="members"
                rest="smaller ones"
            />
        </div>
        <div v-else>
            <h3>Its {{ membersName }}</h3>
            <p>We see this {{ RANK_NAMES[taxon.kind].one }}, but not which of its {{ membersName }} there are.</p>
        </div>
        <slot />
        <chance-details
            :change="taxon.change"
            :tests="tests"
        />
    </detail-columns>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChanceDetails from "@/components/analysis/study/ChanceDetails.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import SampleDetails from "@/components/analysis/study/SampleDetails.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import { isSpecies, RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import { identityText, shortName } from "@/logic/processors/study/ChangeWords";
import { plural } from "@/logic/utils/Formatting";

/** The details of a species, or of a taxon of another rank. A page can add blocks to them. */
const props = defineProps<{
    taxon: ShownTaxon;
    /** The species or families that it is made of, the largest one first. A species has none. */
    parts: ShownTaxon[];
    /** What was tested together with it, for example "4 species". */
    tests: string;
}>();

const members = computed(() => props.parts.map(({ id, name, averages, change, kind }) =>
    ({ id, name: shortName(name), averages, change, isSpecies: kind === "species" })));
/** An order, a class and a phylum are made of families, a genus and a family of species. */
const membersName = computed(() =>
    ["genus", "family"].includes(props.taxon.kind) ? RANK_NAMES.species.many : RANK_NAMES.family.many);
</script>
