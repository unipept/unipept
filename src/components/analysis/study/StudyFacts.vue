<template>
    <dl class="study-facts">
        <div
            v-for="{ title, value, note, isMore, isSpecies } of facts"
            :key="title"
        >
            <dt>{{ title }}</dt>
            <dd>
                <change-mark
                    v-if="isMore !== undefined"
                    :more="isMore"
                />
                <taxon-name
                    :name="value"
                    :is-species="isSpecies"
                />
                <template v-if="note">{{ " " }}<span class="study-facts__note">{{ note }}</span></template>
            </dd>
        </div>
    </dl>
</template>

<script lang="ts">
/** One of the main results of a page. */
export interface StudyFact {
    title: string;
    value: string;
    /** A number that belongs to the value. */
    note?: string;
    /** For a clear change: whether there is more of it, or less. */
    isMore?: boolean;
    /** Whether the value is the name of a species. */
    isSpecies?: boolean;
}
</script>

<script setup lang="ts">
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import TaxonName from "@/components/analysis/study/TaxonName.vue";

/** The main results of a page at a glance: a few short values next to each other, each with its title. */
defineProps<{
    facts: StudyFact[];
}>();
</script>

<style scoped>
/* There is a line between the results. The one before the first result of every row falls outside, and is not visible. */
.study-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 0;
    margin: 0;
    overflow: hidden;
}

.study-facts > div {
    min-width: 0;
    margin-left: -17px;
    padding: 0 33px 0 16px;
    border-left: 1px solid var(--ui-border);
}

.study-facts dt {
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.study-facts dd {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 7px;
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
}

.study-facts__note {
    font-size: 14px;
    font-weight: 400;
    color: var(--ui-text);
}
</style>
