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
            v-model="tooltip"
            activator="parent"
            location="top"
            :text="label"
        />
    </v-btn>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import "@/styles/docs.css";

/**
 * A bordered icon button with its label as tooltip, as high as the other controls in its row. Other attributes, such
 * as a click handler, go to the Vuetify button.
 */
const props = defineProps<{
    icon: string;
    label: string;
    /** Hides the tooltip at once and keeps it from showing, such as while the menu of the button is open. */
    tooltipDisabled?: boolean;
}>();

const tooltip = ref(false);
watch([tooltip, () => props.tooltipDisabled], ([shown, disabled]) => {
    if (shown && disabled) {
        tooltip.value = false;
    }
});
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
