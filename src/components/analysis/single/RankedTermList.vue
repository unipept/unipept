<template>
    <div class="ranked-terms">
        <ol class="docs-rows ranked-terms__list">
            <li
                v-for="term of page"
                :key="term.code"
                class="docs-row ranked-terms__row"
            >
                <div class="docs-row__name ranked-terms__name">
                    <strong>{{ term.name }}</strong>
                    <span class="docs-row__meta">
                        <a
                            :href="term.url"
                            class="docs-link docs-row__code"
                            target="_blank"
                            rel="noreferrer"
                        >{{ term.code }}</a>
                        <span
                            v-if="term.detail"
                            class="ranked-terms__detail"
                        >{{ term.detail }}</span>
                    </span>
                </div>
                <protein-share
                    :count="term.count"
                    :total="top"
                    large
                >
                    {{ proteinCount(term.count) }}
                </protein-share>
            </li>
        </ol>
        <control-pager
            v-if="terms.length > PAGE_SIZE"
            v-model="current"
            class="docs-rows__pager"
            :total="terms.length"
            :size="PAGE_SIZE"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ProteinShare from "@/components/results/functional/ProteinShare.vue";
import ControlPager from "@/components/shared/ControlPager.vue";
import { proteinCount } from "@/logic/utils/SinglePeptideReport";
import "@/styles/docs.css";

export interface RankedTerm {
    code: string;
    name: string;
    /** Small text after the code, such as the category of an InterPro entry. */
    detail?: string;
    /** The number of matched proteins with the term. */
    count: number;
    /** The page of the term on an external site. */
    url: string;
}

/**
 * The terms of one kind of annotation as a ranking, most proteins first, five per page. Each row has the name and the
 * code of the term, and a bar with the number of matched proteins with it. A full bar is the count of the first term of all pages. On a
 * narrow list, the bar and the count are below the name.
 */
const props = defineProps<{
    terms: RankedTerm[];
}>();

const PAGE_SIZE = 5;

const current = ref(1);
const ranked = computed(() => [...props.terms].sort((a, b) => b.count - a.count));
const top = computed(() => ranked.value[0]?.count ?? 0);
const page = computed(() => ranked.value.slice((current.value - 1) * PAGE_SIZE, current.value * PAGE_SIZE));

// Other terms, such as those of a filter, start at the first page.
watch(() => props.terms, () => current.value = 1);
</script>

<style scoped>
.ranked-terms {
    container-type: inline-size;
}

.ranked-terms__list {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(64px, 30%) max-content;
}

.ranked-terms__row {
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
}

.ranked-terms__detail {
    margin-left: 8px;
}

.ranked-terms__row :deep(.protein-share__text) {
    justify-self: end;
    font-size: 13px;
}

/* The name takes the full width, with the bar and the count below it. */
@container (max-width: 480px) {
    .ranked-terms__list {
        grid-template-columns: minmax(0, 1fr) max-content;
    }

    .ranked-terms__name {
        grid-column: 1 / -1;
    }
}
</style>
