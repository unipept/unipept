<template>
    <div
        ref="report"
        class="spa-result"
        tabindex="-1"
        :aria-busy="loading"
    >
        <docs-callout
            v-if="assay.status === AnalysisStatus.Failed"
            type="danger"
            :title="failureMessage.title"
            role="alert"
        >
            <p>{{ failureMessage.text }}</p>
            <details class="spa-report__details">
                <summary>Technical details</summary>
                <pre class="spa-report__error">{{ assay.analysisError }}</pre>
            </details>
            <template #actions>
                <v-btn
                    variant="outlined"
                    prepend-icon="mdi-refresh"
                    @click="retry"
                >
                    Try again
                </v-btn>
            </template>
        </docs-callout>

        <div
            v-else-if="loading"
            class="spa-report__loading"
        />

        <docs-callout
            v-else-if="assay.proteins.length === 0"
            class="docs-fade-in"
            type="info"
            :title="`No UniProt entry contains ${peptide}`"
            title-tag="h2"
        >
            <p v-if="tryptic">
                Unipept looks for the exact sequence in all UniProt entries, and only where trypsin can cut it out of the
                protein. Check the sequence for a modification or a missed cleavage.
            </p>
            <p v-else>
                Unipept looks for the exact sequence in all UniProt entries. Check the sequence for a modification.
            </p>
            <template
                v-if="!equateIl || tryptic"
                #actions
            >
                <v-btn
                    v-if="!equateIl"
                    variant="outlined"
                    :to="singlePeptideRoute(peptide, true, tryptic)"
                >
                    Search with I and L equated
                </v-btn>
                <v-btn
                    v-if="tryptic"
                    variant="outlined"
                    :to="singlePeptideRoute(peptide, equateIl, false)"
                >
                    Search without the tryptic restriction
                </v-btn>
            </template>
        </docs-callout>

        <div
            v-else
            class="spa-report docs-fade-in"
        >
            <single-peptide-header :assay="assay" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import usePeptideAnalysisStore from "@/store/PeptideAnalysisStore";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import SinglePeptideHeader from "@/components/analysis/single/header/SinglePeptideHeader.vue";
import DocsCallout from "@/components/shared/DocsCallout.vue";
import { singlePeptideRoute } from "@/logic/utils/PeptideSequence";
import { useSinglePeptideLoading } from "@/composables/useSinglePeptidePage";
import {
    analysisFailure,
    analysisFailureMessage,
} from "@/logic/utils/SinglePeptideReport";

const props = defineProps<{
    peptide: string;
    equateIl: boolean;
    tryptic: boolean;
}>();

const assay = usePeptideAnalysisStore(
    crypto.randomUUID(),
    props.peptide,
    {
        equate: props.equateIl,
        filter: false,
        useCrap: false,
        tryptic: props.tryptic,
        database: ""
    }
);

assay.analyse();

const report = useTemplateRef<HTMLElement>("report");

/** The button goes away with the callout, so the focus goes to the report, where the result comes. */
const retry = () => {
    report.value?.focus({ preventScroll: true });
    assay.analyse();
};

const loading = computed(() => assay.status !== AnalysisStatus.Finished && assay.status !== AnalysisStatus.Failed);
useSinglePeptideLoading(loading);

/** The title and the text of the callout when the analysis failed, by its cause. */
const failureMessage = computed(() => analysisFailureMessage(
    analysisFailure(assay.analysisError, navigator.onLine),
    assay.peptide
));
</script>

<style scoped>
.spa-result:focus {
    outline: none;
}

.spa-report {
    display: flex;
    flex-direction: column;
    gap: 40px;
}

/* While the peptide is analysed, the search bar shows the progress; this space keeps the footer down. */
.spa-report__loading {
    min-height: 360px;
}

.docs-callout .spa-report__details {
    margin: 16px 0 20px;
}

.spa-report__details summary {
    width: fit-content;
    border-radius: 2px;
    cursor: pointer;
}

.spa-report__details summary:focus-visible {
    outline: 2px solid var(--docs-action);
    outline-offset: 2px;
}

.spa-report__error {
    margin: 8px 0 0;
    padding: 8px 10px;
    border-radius: 4px;
    background: var(--docs-surface);
    font-family: var(--docs-font-mono);
    font-size: 13px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}
</style>
