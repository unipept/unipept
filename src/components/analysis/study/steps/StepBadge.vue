<template>
    <span :class="['step-badge', more ? 'step-badge--more' : 'step-badge--less', { 'step-badge--unsure': unsure }]">
        <change-mark :more="more" />
    </span>
</template>

<script setup lang="ts">
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";

/** The mark on the border of a step that changes, in the colour of the border. It is open when the change is not clear. */
defineProps<{
    more: boolean;
    unsure?: boolean;
}>();
</script>

<style scoped>
.step-badge {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
}

.step-badge--more {
    background: var(--ui-more);
}

.step-badge--less {
    background: var(--ui-less);
}

/* The triangle keeps its distance from the circle at every size. */
.step-badge .change-mark {
    width: 50%;
    height: auto;
    fill: var(--ui-surface);
}

.step-badge--unsure {
    border: 2px solid var(--ui-more);
    background: var(--ui-surface);
}

.step-badge--unsure .change-mark {
    width: 60%;
    fill: var(--ui-more);
}

.step-badge--unsure.step-badge--less {
    border-color: var(--ui-less);
}

.step-badge--unsure.step-badge--less .change-mark {
    fill: var(--ui-less);
}
</style>
