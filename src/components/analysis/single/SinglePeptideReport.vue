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

            <hr class="spa-report__divider">

            <single-peptide-taxonomy-card :assay="assay" />

            <div class="spa-report__group">
                <single-peptide-function-card
                    :annotations="annotations"
                    :function-line="functionLine"
                    :proteins="assay.proteins.length"
                />
                <single-peptide-go-card
                    :annotation="annotations[0]"
                    :peptide="assay.peptide"
                />
                <single-peptide-ec-card
                    :annotation="annotations[1]"
                    :assay="assay"
                />
                <single-peptide-interpro-card
                    :annotation="annotations[2]"
                    :peptide="assay.peptide"
                />
            </div>

            <single-peptide-proteins-card :assay="assay" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from "vue";
import { useRoute } from "vue-router";
import type { MarkdownHeader } from "virtual:docs-pages";
import usePeptideAnalysisStore from "@/store/PeptideAnalysisStore";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import SinglePeptideHeader from "@/components/analysis/single/header/SinglePeptideHeader.vue";
import SinglePeptideTaxonomyCard from "@/components/analysis/single/cards/SinglePeptideTaxonomyCard.vue";
import SinglePeptideFunctionCard from "@/components/analysis/single/cards/SinglePeptideFunctionCard.vue";
import SinglePeptideGoCard from "@/components/analysis/single/cards/SinglePeptideGoCard.vue";
import SinglePeptideEcCard from "@/components/analysis/single/cards/SinglePeptideEcCard.vue";
import SinglePeptideInterproCard from "@/components/analysis/single/cards/SinglePeptideInterproCard.vue";
import SinglePeptideProteinsCard from "@/components/analysis/single/cards/SinglePeptideProteinsCard.vue";
import DocsCallout from "@/components/shared/DocsCallout.vue";
import useReportAnnotations from "@/composables/useReportAnnotations";
import { singlePeptideRoute } from "@/logic/utils/PeptideSequence";
import { useSinglePeptideHeaders, useSinglePeptideLoading } from "@/composables/useSinglePeptidePage";
import { analysisFailure, analysisFailureMessage } from "@/logic/utils/SinglePeptideReport";

/**
 * The report of a single peptide: it analyses the peptide and shows the failure, the absence of matches, or the header
 * and a card per part of the result.
 */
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

const route = useRoute();

const hasResult = computed(() => assay.status === AnalysisStatus.Finished && assay.proteins.length > 0);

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

const { annotations, functionLine } = useReportAnnotations(assay);

// The sections are not on the page while the router follows the hash of the URL, so the page follows it once they are.
watch(hasResult, async result => {
    if (result && route.hash) {
        await nextTick();
        document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView();
    }
});

// On this page

const header = (title: string, slug: string, level: number, children: MarkdownHeader[] = []): MarkdownHeader => ({
    level, title, slug, link: `#${slug}`, children
});

// "On this page" has the headings of the result, and none without a result.
useSinglePeptideHeaders(computed(() => hasResult.value ? [
    header("Taxonomy", "taxonomy", 2),
    header("Function", "function", 2, annotations.value.map(annotation => header(annotation.title, annotation.slug, 3))),
    header("Matched proteins", "proteins", 2)
] : []));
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

/* The Function card and the cards of its parts read as one group. */
.spa-report__group {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

/* The charts and the lines without data of the cards. In fullscreen, a chart has the height of the screen. */
:deep(.spa-report__chart) {
    height: 500px;
}

:deep(.spa-report__empty) {
    margin: 0;
    padding: 14px 16px;
    font-size: 14px;
    color: var(--docs-text-muted);
}

/* Between the header and the cards, with the same space above and below it. */
.spa-report__divider {
    margin: -12px 0;
    border: 0;
    border-top: 1px solid var(--docs-border);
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
