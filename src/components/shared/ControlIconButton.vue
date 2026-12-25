<template>
    <v-btn
        class="control-icon-button"
        variant="text"
        icon
        :aria-label="label"
    >
        <v-icon
            :icon="icon"
            size="18"
        />
        <v-tooltip
            activator="parent"
            location="top"
            :text="label"
        />
    </v-btn>
</template>

<script setup lang="ts">
import "@/styles/docs.css";

/**
 * A bordered icon button with its label as tooltip, as high as the other controls in its row. Other attributes, such
 * as a click handler, go to the Vuetify button.
 */
defineProps<{
    icon: string;
    label: string;
}>();
</script>

<style scoped>
.control-icon-button {
    width: var(--docs-control-height);
    height: var(--docs-control-height);
    border: 1px solid var(--docs-border);
    border-radius: var(--docs-control-radius);
    color: var(--docs-text-muted);
}
</style>
