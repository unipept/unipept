<template>
    <report-card
        id="function"
        title="Function"
        :result="functionLine"
    >
        <div class="spa-report__overview">
            <div
                v-for="annotation of annotations"
                :key="annotation.slug"
                class="spa-report__overview-line"
            >
                <router-link
                    :to="{ query: route.query, hash: `#${annotation.slug}` }"
                    class="docs-link"
                >
                    {{ annotation.title }}
                </router-link>
                <protein-share
                    :count="annotation.annotated"
                    :total="proteins"
                >
                    {{ annotation.counts }}
                </protein-share>
            </div>
        </div>

        <template #footer>
            Each list has the terms on more than {{ DEFAULT_PERCENTAGE }}% of the proteins with an annotation of its kind.
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";
import ReportCard from "@/components/shared/ReportCard.vue";
import ProteinShare from "@/components/analysis/single/parts/ProteinShare.vue";
import type { Annotation } from "@/composables/useReportAnnotations";
import { DEFAULT_PERCENTAGE } from "@/logic/processors/functional/FunctionalAggregation";

/**
 * The Function card of the single peptide report: for each kind of annotation, a link to its card and the share of the
 * matched proteins with it.
 */
defineProps<{
    annotations: Annotation[];
    /** The line of all annotations, below the title. */
    functionLine: string;
    /** The number of matched proteins. */
    proteins: number;
}>();

const route = useRoute();
</script>

<style scoped>
/*
 * One line per kind of annotation: the link to its part with the counts below it, and a bar with its share of the
 * matched proteins on the right. The bars of all lines have the same length, at most 240 px.
 */
.spa-report__overview {
    display: grid;
    grid-template-columns: max-content minmax(48px, 240px);
    gap: 10px 16px;
    padding: 12px 16px 14px;
    font-size: 13px;
}

.spa-report__overview-line {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    line-height: 1.35;
}

.spa-report__overview-line > a {
    grid-area: 1 / 1;
}

.spa-report__overview-line :deep(.protein-share__bar) {
    grid-area: 1 / 2 / 3;
}

.spa-report__overview-line :deep(.protein-share__text) {
    grid-area: 2 / 1;
    font-size: 12px;
    color: var(--docs-text-muted);
}
</style>
