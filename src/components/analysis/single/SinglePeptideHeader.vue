<template>
    <header class="spa-header">
        <docs-callout
            v-if="cutoffUsed"
            type="warning"
            title="Not all matched proteins"
        >
            <p>
                This peptide matches more proteins than the limit of the Unipept API. The results below use the first
                {{ formatNumber(assay.proteins.length) }} matched proteins and are possibly not representative.
            </p>
        </docs-callout>

        <dl class="spa-header__facts">
            <single-peptide-fact label="Lowest common ancestor">
                <a
                    v-if="lca && lca.id !== 1"
                    :href="ncbiUrl(lca.id)"
                    class="docs-link"
                    target="_blank"
                    rel="noreferrer"
                >{{ lca.name }}</a>
                <template v-else>
                    root
                </template>
                <span
                    v-if="lca && lca.id !== 1"
                    class="spa-header__rank"
                >{{ lca.rank }}</span>
            </single-peptide-fact>
            <single-peptide-fact label="UniProt entries">
                {{ cutoffUsed ? "> " : "" }}{{ formatNumber(assay.proteins.length) }}
            </single-peptide-fact>
            <single-peptide-fact label="Organisms">
                {{ formatNumber(organismCount) }}
            </single-peptide-fact>
            <single-peptide-fact label="Annotated proteins">
                {{ formatNumber(annotatedCount) }} of {{ formatNumber(assay.proteins.length) }}
            </single-peptide-fact>
            <single-peptide-fact
                label="Lineage"
                :label-id="lineageId"
                wide
            >
                <single-peptide-lineage
                    :assay="assay"
                    :aria-labelledby="lineageId"
                />
            </single-peptide-fact>
        </dl>
    </header>
</template>

<script setup lang="ts">
import { computed, useId } from "vue";
import useOntologyStore from "@/store/OntologyStore";
import { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import SinglePeptideLineage from "@/components/analysis/single/SinglePeptideLineage.vue";
import SinglePeptideFact from "@/components/analysis/single/SinglePeptideFact.vue";
import DocsCallout from "@/components/shared/DocsCallout.vue";
import { formatNumber } from "@/logic/utils/Formatting";

/** The header of the report of a peptide: a warning when the API limits the matches, and the facts of the result. */
const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

const { getNcbiDefinition } = useOntologyStore();

const lineageId = useId();

const lca = computed(() => getNcbiDefinition(props.assay.lca));

const organismCount = computed(() => new Set(props.assay.proteins.map(protein => protein.taxonId)).size);

const peptideData = computed(() => props.assay.peptideToData?.get(props.assay.peptide));
const cutoffUsed = computed(() => peptideData.value?.cutoffUsed ?? false);
/** The number of matched proteins with at least one functional annotation. */
const annotatedCount = computed(() => peptideData.value?.faCounts.all ?? 0);

const ncbiUrl = (id: number) => `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?mode=Info&id=${id}`;
</script>

<style scoped>
.spa-header {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.spa-header__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 16px 48px;
    margin: 0;
}

.spa-header__rank {
    margin-left: 8px;
    font-size: 14px;
    font-weight: 400;
    color: var(--docs-text-muted);
}
</style>
