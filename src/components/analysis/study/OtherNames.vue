<template>
    <detail-block :title="title">
        <faded-scroll
            tag="ul"
            class="other-names"
        >
            <li
                v-for="{ name, code } of names"
                :key="name + code"
            >
                {{ name }} <span v-if="code">{{ code }}</span>
            </li>
        </faded-scroll>
    </detail-block>
</template>

<script setup lang="ts">
import DetailBlock from "@/components/analysis/study/DetailBlock.vue";
import FadedScroll from "@/components/shared/FadedScroll.vue";

/** The other names of the same proteins, as a block of the details. */
defineProps<{
    title: string;
    names: { name: string, code?: string }[];
}>();
</script>

<style scoped>
.other-names {
    max-height: 208px;
    margin: 8px 0 0 !important;
    padding: 0 !important;
    list-style: none;
}

.other-names li {
    padding: 5px 0;
    border-top: 1px solid var(--ui-border);
    font-size: 14px;
    line-height: 19px;
}

.other-names li span {
    color: var(--ui-text-muted);
    white-space: nowrap;
}
</style>
