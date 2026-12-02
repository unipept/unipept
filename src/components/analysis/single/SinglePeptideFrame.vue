<template>
    <div :class="['docs-frame', 'spa-frame', { 'spa-frame--toc': hasToc }]">
        <div :class="['docs-layout__bar', 'spa-frame__bar', { 'spa-frame__bar--empty': !hasToc }]">
            <docs-toc-menu
                v-if="hasToc"
                :headers="headers!"
            />
        </div>
        <div :class="['spa-frame__grid', { 'spa-frame__grid--toc': hasToc }]">
            <div class="spa-frame__main">
                <div
                    v-if="$slots.top"
                    class="spa-frame__top"
                >
                    <slot name="top" />
                </div>
                <slot />
            </div>
            <aside
                v-if="hasToc"
                ref="toc"
                :class="['spa-frame__toc', 'docs-sticky-column', tocFade]"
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
 * The frame of a single peptide page, with the width, padding and "On this page" of the docs pages: the top slot, such
 * as the search bar, and the content below it, with the "On this page" column beside both while there are headings.
 * The frame is a container named spa-frame, so that content can size itself to the width of the whole frame.
 */
const props = defineProps<{
    headers?: MarkdownHeader[];
}>();

const toc = useTemplateRef<HTMLElement>("toc");
const { classes: tocFade } = useScrollFade(toc);

const hasToc = computed(() => (props.headers?.length ?? 0) > 0);
</script>

<style scoped>
.spa-frame {
    container: spa-frame / inline-size;
    color: var(--docs-text);
}

/* The space between the top slot and the content: --spa-frame-gap, with a move when it changes. */
.spa-frame__top {
    margin-bottom: var(--spa-frame-gap, 32px);
}

@media (prefers-reduced-motion: no-preference) {
    .spa-frame__top {
        transition: margin-bottom 0.3s ease;
    }
}

.spa-frame__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
}

.spa-frame__grid--toc {
    grid-template-columns: minmax(0, 1fr) var(--docs-toc-width);
}

.spa-frame__main {
    min-width: 0;
}

/*
 * The breakpoint of the docs pages: below 1280 px "On this page" is a menu in a bar from edge to edge at the top of
 * the page, as on the docs pages. Without headings, the bar is empty and keeps its place, so that the page does not
 * move when a result brings the headings.
 */
@media (max-width: 1279.98px) {
    .spa-frame--toc {
        --docs-bar-height: 44px;
    }

    .spa-frame__grid--toc {
        grid-template-columns: minmax(0, 1fr);
    }

    .spa-frame__toc {
        display: none;
    }

    .spa-frame__bar {
        display: flex;
        margin-right: calc(-1 * var(--docs-gutter));
        margin-left: calc(-1 * var(--docs-gutter));
        padding: 0 var(--docs-gutter);
    }

    .spa-frame__bar--empty {
        position: static;
        border-bottom-color: transparent;
        background: none;
    }
}
</style>
