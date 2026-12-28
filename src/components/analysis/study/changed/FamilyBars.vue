<template>
    <table class="family-bars">
        <thead>
            <tr>
                <th scope="col">
                    <span class="d-sr-only">Family</span>
                </th>
                <th
                    scope="col"
                    class="family-bars__less"
                >
                    less
                </th>
                <th scope="col">more</th>
            </tr>
        </thead>
        <tbody>
            <tr
                v-for="{ id, name, less, more } of families"
                :key="id"
            >
                <th scope="row">{{ name }}</th>
                <td class="family-bars__less">
                    <div>
                        <strong>{{ formatNumber(less) }}</strong>
                        <span :style="{ width: barWidth(less) }" />
                    </div>
                </td>
                <td class="family-bars__more">
                    <div>
                        <span :style="{ width: barWidth(more) }" />
                        <strong>{{ formatNumber(more) }}</strong>
                    </div>
                </td>
            </tr>
        </tbody>
    </table>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ShownFamilyChanges } from "@/components/analysis/study/changed/ShownChange";
import { formatNumber } from "@/logic/utils/Formatting";

/** For every family two bars: how many of its functions go down, and how many go up. */
const props = defineProps<{
    families: ShownFamilyChanges[];
}>();

const largest = computed(() => Math.max(...props.families.flatMap(({ less, more }) => [less, more])));
/** The largest bar leaves room for its number. */
const barWidth = (count: number) => `calc(${count / largest.value} * (100% - 44px))`;
</script>

<style scoped>
.family-bars {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
}

.family-bars :is(th, td) {
    padding: 5px 0;
    font-size: 14px !important;
    font-weight: 500;
    line-height: 20px;
    text-align: left;
}

.family-bars th:first-child {
    width: 178px;
    padding-right: 8px;
    overflow-wrap: anywhere;
}

.family-bars thead th {
    padding: 0 8px 2px;
    font-size: 13px !important;
    font-weight: 400;
    color: var(--ui-text-muted);
}

.family-bars .family-bars__less {
    border-right: 1px solid var(--ui-border-strong);
    text-align: right;
}

.family-bars td div {
    display: flex;
    align-items: center;
    gap: 8px;
}

.family-bars__less div {
    justify-content: flex-end;
}

.family-bars td span {
    height: 24px;
}

.family-bars__less span {
    margin-right: 1px;
    border-radius: 3px 0 0 3px;
    background: var(--ui-less);
}

.family-bars__more span {
    margin-left: 1px;
    border-radius: 0 3px 3px 0;
    background: var(--ui-more);
}

.family-bars strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}

@media (max-width: 600px) {
    .family-bars th:first-child {
        width: 148px;
        font-size: 13px !important;
    }
}
</style>
