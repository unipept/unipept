<template>
    <detail-columns>
        <sample-details
            :shares="taxon"
            :change="taxon.change"
        >
            Part of all microbes.
        </sample-details>
        <detail-block
            v-if="isSpecies(taxon)"
            title="Is it really this species?"
            :facts="[{ name: 'Peptides of this species only', value: formatNumber(taxon.ownPeptides) }]"
        >
            <template #answer>{{ identityText(taxon.ownPeptides) }}</template>
            <template #note>The more peptides match no other species, the more certain it is.</template>
        </detail-block>
        <detail-block
            v-else
            :title="`Which ${membersName} are in it?`"
        >
            <share-list
                v-if="members.length > 0"
                :items="members"
            />
            <p v-else>We see this {{ RANK_NAMES[taxon.kind].one }}, but not which of its {{ membersName }} there are.</p>
        </detail-block>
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
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import DetailColumns from "@/components/analysis/study/DetailColumns.vue";
import SampleDetails from "@/components/analysis/study/SampleDetails.vue";
import ShareList from "@/components/analysis/study/ShareList.vue";
import { isSpecies, RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import { identityText, shortName } from "@/logic/processors/study/ChangeWords";
import { formatNumber } from "@/logic/utils/Formatting";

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
