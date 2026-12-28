<template>
    <table class="reason-counts">
        <tbody>
            <tr
                v-for="{ title, all, more } of rows"
                :key="title"
            >
                <th scope="row">{{ title }}</th>
                <td>
                    <div
                        class="reason-counts__marks"
                        role="img"
                        :aria-label="`${more} more, ${all - more} less`"
                    >
                        <change-mark
                            v-for="place of all"
                            :key="place"
                            :more="place <= more"
                        />
                    </div>
                </td>
                <td>{{ formatNumber(all) }}</td>
            </tr>
        </tbody>
    </table>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import type { PathwayReason } from "@/logic/processors/study/PathwayReasons";
import { reasonCounts } from "@/logic/processors/study/ReasonWords";
import { formatNumber } from "@/logic/utils/Formatting";

/** How many pathways change for each reason, with a mark for every pathway. */
const props = defineProps<{
    reasons: Pick<PathwayReason, "reason" | "change">[];
}>();

const rows = computed(() => reasonCounts(props.reasons));
</script>

<style scoped>
.reason-counts {
    width: 100%;
    border-collapse: collapse;
}

.reason-counts tr + tr {
    border-top: 1px solid var(--ui-border);
}

.reason-counts :is(th, td) {
    padding: 8px 0;
    font-size: 14px !important;
    line-height: 20px;
    text-align: left;
}

.reason-counts th {
    width: 52%;
    padding-right: 12px;
    font-weight: 500;
}

.reason-counts td:last-child {
    width: 40px;
    font-weight: 600;
    text-align: right;
    color: var(--ui-text-strong);
}

.reason-counts__marks {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
}

.reason-counts__marks .change-mark {
    width: 14px;
    height: 14px;
}
</style>
