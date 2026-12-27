<template>
    <div :class="['ui-callout', type, 'custom-block', { 'ui-callout--untitled': !title }]">
        <component
            :is="titleTag"
            v-if="title"
            class="custom-block-title"
        >
            {{ title }}
        </component>
        <slot />
        <div
            v-if="$slots.actions"
            class="ui-callout__actions"
        >
            <slot name="actions" />
        </div>
    </div>
</template>

<script setup lang="ts">
/**
 * The info panel of the site: a tip, info, success, warning or danger block, with the markup and the look of such a
 * block in the Markdown of the docs pages. The text is in paragraphs, a <details> in it opens and closes, and buttons go
 * in the actions slot. A panel that appears while the user is on the page takes role="alert", so that a screen reader
 * reads it.
 */
withDefaults(defineProps<{
    type: "tip" | "info" | "success" | "warning" | "danger";
    /** Without a title, the icon is in front of the text. */
    title?: string;
    /** The element of the title, such as h1 when the block is the main content of a page. */
    titleTag?: string;
}>(), {
    titleTag: "p"
});
</script>

<style scoped>
.ui-callout__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
}

/* A button can be a link, which has the colour of links on some pages. */
.ui-callout :deep(.v-btn) {
    color: inherit;
    border-radius: var(--ui-control-radius);
    letter-spacing: normal;
    text-transform: none;
}
</style>
