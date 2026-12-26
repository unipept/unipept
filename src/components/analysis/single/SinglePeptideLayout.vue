<template>
    <div :class="['docs-frame', 'spa-layout', { 'spa-layout--toc': hasToc }]">
        <div :class="['docs-layout__bar', 'spa-layout__bar', { 'spa-layout__bar--empty': !hasToc }]">
            <docs-toc-menu
                v-if="hasToc"
                :headers="headers!"
            />
        </div>
        <div :class="['spa-layout__grid', { 'spa-layout__grid--toc': hasToc }]">
            <div class="spa-layout__main">
                <div
                    v-if="$slots.top"
                    class="spa-layout__top"
                >
                    <slot name="top" />
                </div>
                <slot />
            </div>
            <aside
                v-if="hasToc"
                ref="toc"
                :class="['docs-layout__toc', 'docs-sticky-column', tocFade]"
            >
                <docs-toc :headers="headers!" />
            </aside>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from "vue";
import type { MarkdownHeader } from "virtual:docs-pages";
import DocsToc from "@/components/docs/DocsToc.vue";
import DocsTocMenu from "@/components/docs/DocsTocMenu.vue";
import useScrollFade from "@/composables/docs/useScrollFade";
import "@/styles/docs.css";

/**
 * The layout of a single peptide page, with the width, padding and "On this page" of the docs pages: the top slot, such
 * as the search bar, and the content below it, with the "On this page" column beside both while there are headings.
 * The layout is a container named spa-layout, so that content can size itself to the whole width of the layout.
 */
const props = defineProps<{
    headers?: MarkdownHeader[];
}>();

const toc = useTemplateRef<HTMLElement>("toc");
const { classes: tocFade } = useScrollFade(toc);

const hasToc = computed(() => (props.headers?.length ?? 0) > 0);
</script>

<style scoped>
.spa-layout {
    container: spa-layout / inline-size;
    color: var(--docs-text);
}

/* The space between the top slot and the content: --spa-layout-gap, with a move when it changes. */
.spa-layout__top {
    margin-bottom: var(--spa-layout-gap, 32px);
}

@media (prefers-reduced-motion: no-preference) {
    .spa-layout__top {
        transition: margin-bottom 0.3s ease;
    }
}

.spa-layout__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
}

.spa-layout__grid--toc {
    grid-template-columns: minmax(0, 1fr) var(--docs-toc-width);
}

.spa-layout__main {
    min-width: 0;
}

/*
 * The breakpoint of the docs pages: below 1280 px "On this page" is a menu in a bar from edge to edge at the top of
 * the page, as on the docs pages. Without headings, the bar is empty and keeps its place, so that the page does not
 * move when a result brings the headings.
 */
@media (max-width: 1279.98px) {
    .spa-layout--toc {
        --docs-bar-height: 44px;
    }

    .spa-layout__grid--toc {
        grid-template-columns: minmax(0, 1fr);
    }

    .spa-layout__bar {
        margin-left: calc(-1 * var(--docs-gutter));
        padding-left: var(--docs-gutter);
    }

    .spa-layout__bar--empty {
        position: static;
        border-bottom-color: transparent;
        background: none;
    }
}
</style>
