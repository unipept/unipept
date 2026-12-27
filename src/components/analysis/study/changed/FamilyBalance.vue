<template>
    <section
        class="family-balance"
        aria-labelledby="per-family"
    >
        <div class="family-balance__text">
            <h2 id="per-family">Per family</h2>
            <p>
                We compare a function with all the protein of its own family. So a family that only becomes more common
                does not count as a change here.
            </p>
        </div>
        <table>
            <thead>
                <tr>
                    <th scope="col">
                        <span class="d-sr-only">Family</span>
                    </th>
                    <th
                        scope="col"
                        class="family-balance__less"
                    >
                        less
                    </th>
                    <th scope="col">more</th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="{ id, name, less, more } of shown"
                    :key="id"
                >
                    <th scope="row">{{ name }}</th>
                    <td class="family-balance__less">
                        <div>
                            <strong>{{ formatNumber(less) }}</strong>
                            <span :style="{ width: barWidth(less) }" />
                        </div>
                    </td>
                    <td class="family-balance__more">
                        <div>
                            <span :style="{ width: barWidth(more) }" />
                            <strong>{{ formatNumber(more) }}</strong>
                        </div>
                    </td>
                </tr>
            </tbody>
        </table>
        <button
            v-if="families.length > ROWS"
            type="button"
            class="ui-link family-balance__all"
            @click="showsAll = !showsAll"
        >
            {{ showsAll ? `Show the ${ROWS} families with the most changes` : `Show all ${families.length} families` }}
        </button>
    </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { formatNumber } from "@/logic/utils/Formatting";

/** For every family how many of its functions go down, and how many go up. */
const props = defineProps<{
    /** The one with the most changes first. */
    families: { id: NcbiId, name: string, less: number, more: number }[];
}>();

/** The number of families, until the user asks for all of them. */
const ROWS = 6;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? props.families : props.families.slice(0, ROWS));

const largest = computed(() => Math.max(...props.families.flatMap(({ less, more }) => [less, more])));
/** The largest bar leaves room for its number. */
const barWidth = (count: number) => `calc(${count / largest.value} * (100% - 44px))`;
</script>

<style scoped>
.family-balance {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 40px;
    padding: 14px 16px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
}

.family-balance__text {
    flex: 1 1 260px;
}

.family-balance h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
}

.family-balance p {
    max-width: 60ch;
    margin: 4px 0 0 !important;
    font-size: 14px;
    line-height: 21px;
    color: var(--ui-text-muted);
    text-wrap: pretty;
}

.family-balance table {
    flex: 1 1 300px;
    min-width: 0;
    max-width: 620px;
    table-layout: fixed;
    border-collapse: collapse;
}

.family-balance :is(th, td) {
    padding: 5px 0;
    font-size: 14px !important;
    font-weight: 500;
    line-height: 20px;
    text-align: left;
}

.family-balance th:first-child {
    width: 34%;
    padding-right: 8px;
    overflow-wrap: anywhere;
}

.family-balance thead th {
    padding: 0 8px 2px;
    font-size: 13px !important;
    font-weight: 400;
    color: var(--ui-text-muted);
}

.family-balance .family-balance__less {
    border-right: 1px solid var(--ui-border-strong);
    text-align: right;
}

.family-balance td div {
    display: flex;
    align-items: center;
    gap: 8px;
}

.family-balance__less div {
    justify-content: flex-end;
}

.family-balance td span {
    height: 24px;
}

.family-balance__less span {
    margin-right: 1px;
    border-radius: 3px 0 0 3px;
    background: var(--ui-less);
}

.family-balance__more span {
    margin-left: 1px;
    border-radius: 0 3px 3px 0;
    background: var(--ui-more);
}

.family-balance strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}

@media (max-width: 600px) {
    .family-balance th:first-child {
        width: 120px;
    }
}

.family-balance__all {
    flex-basis: 100%;
    font-size: 14px;
    text-align: left;
}
</style>
