<template>
    <div :class="['docs-callout', type, 'custom-block']">
        <component
            :is="titleTag"
            class="custom-block-title"
        >
            {{ title ?? type.toUpperCase() }}
        </component>
        <slot />
        <div
            v-if="$slots.actions"
            class="docs-callout__actions"
        >
            <slot name="actions" />
        </div>
    </div>
</template>

<script setup lang="ts">
import "@/styles/docs.css";

/**
 * A tip, info, warning or danger block, with the markup and the look of such a block in the Markdown of the docs
 * pages. Without a title, the title is the type, as in the Markdown. Buttons go in the actions slot.
 */
withDefaults(defineProps<{
    type: "tip" | "info" | "warning" | "danger";
    title?: string;
    /** The element of the title, such as h1 when the block is the main content of a page. */
    titleTag?: string;
}>(), {
    title: undefined,
    titleTag: "p"
});
</script>

<style scoped>
.docs-callout__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
}

.docs-callout__actions :deep(.v-btn) {
    border-radius: var(--docs-control-radius);
    letter-spacing: normal;
    text-transform: none;
}
</style>
