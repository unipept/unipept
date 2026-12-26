<template>
    <single-peptide-layout
        :headers="headers"
        :style="{ '--spa-layout-gap': home ? '32px' : '44px' }"
    >
        <template #top>
            <span
                role="status"
                class="d-sr-only"
            >{{ loading ? `Analysing ${sequence}` : "" }}</span>
            <h1 class="spa-page__title">
                Single Peptide Analysis
            </h1>
            <div :class="['docs-fold', { 'docs-fold--closed': !home }]">
                <div>
                    <p class="spa-page__lead">
                        Find the UniProt entries that contain a peptide, their taxonomy and their function.
                    </p>
                </div>
            </div>
            <single-peptide-search-bar
                class="spa-page__search"
                :sequence="sequence"
                :equate-il="home || equateIl"
                :tryptic="tryptic"
                :large="home"
                :analysing="loading"
                :loading="progress"
            />
            <div :class="['docs-fold', { 'docs-fold--closed': !home }]">
                <div>
                    <single-peptide-examples
                        class="spa-page__examples"
                        :disabled="progress"
                    />
                </div>
            </div>
        </template>

        <router-view v-slot="{ Component }">
            <view-transition
                :view="view"
                :follow-resize="false"
            >
                <component :is="Component" />
            </view-transition>
        </router-view>
    </single-peptide-layout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import { refDebounced } from "@vueuse/core";
import SinglePeptideSearchBar from "@/components/analysis/single/search/SinglePeptideSearchBar.vue";
import SinglePeptideLayout from "@/components/analysis/single/SinglePeptideLayout.vue";
import SinglePeptideExamples from "@/components/analysis/single/search/SinglePeptideExamples.vue";
import ViewTransition from "@/components/shared/ViewTransition.vue";
import { provideSinglePeptideHeaders, provideSinglePeptideLoading } from "@/composables/useSinglePeptidePage";
import "@/styles/docs.css";

/**
 * The single peptide pages, with and without a peptide. The title and the search bar stay on the page when the
 * peptide changes: the lead below the title folds away when a peptide is searched, the bar gets its normal size, and
 * the content below it fades from the start page to the report, or from one report to another.
 *
 * The title is the h1 of every single peptide page.
 *
 * On the start page, the examples are below the search bar. They fold away on a report.
 *
 * While a peptide is analysed, the search bar shows the progress, and its buttons and the examples are disabled. This
 * starts only after 250 ms, so that a short analysis shows no loader.
 */

const route = useRoute();

const home = computed(() => !route.params.sequence);
const sequence = computed(() => ((route.params.sequence as string | undefined) ?? "").toUpperCase());
const equateIl = computed(() => route.query.equate === "true");
const tryptic = computed(() => route.query.tryptic === "true");

/** The content below the search bar: the start page, or the report of a peptide with its settings. */
const view = computed(() => home.value ? "home" : `${sequence.value}/${equateIl.value}/${tryptic.value}`);

const headers = provideSinglePeptideHeaders();
const loading = provideSinglePeptideLoading();
const progress = refDebounced(loading, () => loading.value ? 250 : 0);
</script>

<style scoped>
.spa-page__title {
    margin: 0 0 16px;
    color: var(--docs-text-strong);
    font-size: 32px;
    font-weight: 600;
    line-height: 1.25;
}

.spa-page__lead {
    max-width: 640px;
    margin: 0 !important;
    padding-bottom: 24px;
    color: var(--docs-text-muted) !important;
    font-size: 18px;
    line-height: 1.5;
}

.spa-page__examples {
    padding-top: 12px;
}

/*
 * On a wide screen, the search bar takes 65 % of the width of the layout, also beside "On this page" on a report, so
 * that it has the same width on the start page and on a report.
 */
@container spa-layout (min-width: 960px) {
    .spa-page__search {
        width: 65cqw;
    }
}
</style>
