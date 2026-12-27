<template>
    <v-list-item
        class="project-drawer-item"
        density="compact"
        :to="to"
        :role="to ? undefined : 'button'"
        :aria-label="title"
        :prepend-icon="icon"
        :title="small ? undefined : title"
    >
        <v-tooltip
            v-if="small"
            activator="parent"
            location="end"
            :text="title"
        />
    </v-list-item>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";

/** A line of the bar on the left: a link to a page, or a button. In the small bar, the name is the tooltip. */
defineProps<{
    title: string;
    icon: string;
    to?: RouteLocationRaw;
    small?: boolean;
}>();
</script>

<style scoped>
.project-drawer-item {
    color: var(--ui-text);
}

.project-drawer-item :deep(.v-icon) {
    color: var(--ui-text-muted);
    opacity: 1;
}

.project-drawer-item :deep(.v-list-item__spacer) {
    width: 16px;
}

.project-drawer-item :deep(.v-list-item-title) {
    font-size: 14px;
}

.project-drawer-item.v-list-item--active {
    background: var(--ui-selected);
    color: var(--ui-selected-text);
}

.project-drawer-item.v-list-item--active :deep(.v-icon) {
    color: var(--ui-selected-text);
}

.project-drawer-item.v-list-item--active :deep(.v-list-item-title) {
    font-weight: 600;
}

.project-drawer-item.v-list-item--active > :deep(.v-list-item__overlay) {
    opacity: 0;
}
</style>
