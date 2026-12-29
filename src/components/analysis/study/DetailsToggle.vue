<template>
    <button
        type="button"
        class="details-toggle"
        :aria-expanded="open"
        :aria-label="label"
        v-bind="{ [NOT_IN_FIGURE]: '' }"
    >
        <v-icon
            icon="mdi-chevron-down"
            size="22"
        />
    </button>
</template>

<script setup lang="ts">
import { NOT_IN_FIGURE } from "@/logic/utils/FigureSvg";

/** The arrow that opens and closes details, everywhere in the comparison of groups. It points up when they are open. */
defineProps<{
    open: boolean;
    /** What it opens, for example "Details of Bacteroidaceae". */
    label: string;
}>();
</script>

<style scoped>
.details-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--ui-text-muted);
    cursor: pointer;
}

.details-toggle:hover {
    background: var(--ui-border);
    color: var(--ui-text-strong);
}

.details-toggle:focus-visible {
    outline: 2px solid var(--ui-action);
    outline-offset: 1px;
}

.details-toggle[aria-expanded="true"] .v-icon {
    transform: rotate(180deg);
}

@media (prefers-reduced-motion: no-preference) {
    .details-toggle .v-icon {
        transition: transform 0.15s ease;
    }
}
</style>
