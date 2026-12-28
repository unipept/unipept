<template>
    <control-pager
        v-if="total > size"
        v-model="page"
        class="list-pager"
        :total="total"
        :size="size"
        :rows="rows"
    />
</template>

<script setup lang="ts">
import ControlPager from "@/components/shared/controls/ControlPager.vue";

/** The pages of a long list, always below it. A list that fits on one page has none. */
defineProps<{
    total: number;
    size: number;
    /** What the rows are, for example "species". */
    rows: string;
}>();

/** The page, from 1. */
const page = defineModel<number>({ required: true });
</script>

<style scoped>
.list-pager {
    padding: 6px 16px;
    border-top: 1px solid var(--ui-border);
}
</style>
