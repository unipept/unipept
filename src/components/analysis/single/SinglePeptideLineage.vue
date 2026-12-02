<template>
    <ol class="spa-lineage">
        <li
            v-for="step of strip.steps"
            :key="step.id"
        >
            <v-sheet
                :class="['spa-lineage__step', { 'spa-lineage__step--lca': step.lca }]"
                :color="step.lca ? 'var(--docs-data)' : 'var(--docs-data-soft)'"
                rounded="lg"
            >
                <span class="spa-lineage__label">{{ step.lca && step.id !== 1 ? `${step.rank} · LCA` : step.rank }}</span>
                <a
                    v-if="step.id !== 1"
                    :href="ncbiUrl(step.id)"
                    target="_blank"
                    rel="noreferrer"
                    class="spa-lineage__name docs-link"
                >{{ step.name }}</a>
                <span
                    v-else
                    class="spa-lineage__name"
                >{{ step.name }}</span>
            </v-sheet>
        </li>
        <li v-if="strip.below">
            <v-sheet
                class="spa-lineage__step spa-lineage__below"
                rounded="lg"
            >
                <span class="spa-lineage__label">Below the LCA</span>
                <router-link
                    :to="{ query: route.query, hash: '#taxonomy' }"
                    class="spa-lineage__name docs-link"
                >
                    {{ strip.below.count }} {{ strip.below.label }}
                </router-link>
            </v-sheet>
        </li>
    </ol>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import useOntologyStore from "@/store/OntologyStore";
import { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import { lineageStrip } from "@/logic/ontology/taxonomic/LineageStrip";

const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

const route = useRoute();
const { getNcbiDefinition } = useOntologyStore();

const strip = computed(() => lineageStrip(props.assay.commonLineage, props.assay.lca, getNcbiDefinition, props.assay.ncbiTree));

const ncbiUrl = (id: number) => `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?mode=Info&id=${id}`;
</script>

<style scoped>
.spa-lineage {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
}

/* The cards grow to fill each row. */
.spa-lineage > li {
    display: flex;
    flex: 1 1 auto;
}

/* The border is transparent on the steps, so that they are as high as the dashed block below the LCA. */
.spa-lineage__step {
    display: flex;
    flex: 1;
    flex-direction: column;
    padding: 8px 16px;
    border: 1px solid transparent;
    color: var(--docs-data-text);
    line-height: 1.3;
}

.spa-lineage__label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.8;
}

.spa-lineage__name {
    font-size: 15px;
    font-weight: 600;
}

/*
 * The steps of the lineage are data, in the blues of the data graphics: a link takes the text colour of its card, with
 * its underline. The link below the LCA keeps the colour of links.
 */
.spa-lineage__step:not(.spa-lineage__below) .docs-link,
.spa-lineage__step:not(.spa-lineage__below) .docs-link:hover {
    color: inherit;
    text-decoration-color: currentColor;
}

.spa-lineage__step--lca {
    color: var(--docs-on-data);
}

.spa-lineage__below {
    border: 1px dashed var(--docs-text-muted);
    background: var(--docs-surface);
    color: var(--docs-text-muted);
}
</style>
