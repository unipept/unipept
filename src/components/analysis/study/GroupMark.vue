<template>
    <span
        :class="['group-mark', { 'group-mark--second': second }]"
        aria-hidden="true"
    />
</template>

<script setup lang="ts">
/** The mark of a group in a comparison: a ring for the first group, and a disc for the second. */
defineProps<{
    second?: boolean;
}>();
</script>

<style scoped>
.group-mark {
    display: inline-block;
    flex: none;
    width: 14px;
    height: 14px;
    border: 3px solid var(--ui-text-muted);
    border-radius: 50%;
}

.group-mark--second {
    background: var(--ui-text-muted);
}
</style>
