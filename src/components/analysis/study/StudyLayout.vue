<template>
    <div :class="['ui-frame', 'study-layout', { 'study-layout--toc': headings.length > 0 }]">
        <div
            v-if="headings.length > 0"
            class="ui-layout__bar study-layout__bar"
        >
            <page-toc-menu :headers="headings" />
        </div>
        <div class="study-layout__grid">
            <div
                ref="content"
                class="study-layout__content"
            >
                <slot />
            </div>
            <faded-scroll
                v-if="headings.length > 0"
                tag="aside"
                class="ui-layout__toc study-layout__toc ui-sticky-column"
            >
                <page-toc :headers="headings" />
            </faded-scroll>
        </div>
    </div>
</template>

<script setup lang="ts">
import { useTemplateRef } from "vue";
import FadedScroll from "@/components/shared/FadedScroll.vue";
import PageToc from "@/components/shared/PageToc.vue";
import PageTocMenu from "@/components/shared/PageTocMenu.vue";
import usePageHeadings from "@/composables/usePageHeadings";

/**
 * The layout of a page that compares groups: the page itself, with "On this page" beside it when it has more than one
 * card with a title. The menu of the project takes a part of the screen, so the width that is left decides whether "On
 * this page" is a column or a menu in the bar.
 */
const content = useTemplateRef<HTMLElement>("content");
const headings = usePageHeadings(content);

</script>

<style scoped>
.study-layout {
    container: study-layout / inline-size;
    color: var(--ui-text);
}

.study-layout__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
}

.study-layout__content {
    min-width: 0;
}

.study-layout__bar {
    margin-left: calc(-1 * var(--ui-gutter));
    padding-left: var(--ui-gutter);
}

@media (min-width: 1280px) {
    @container study-layout (min-width: 1060px) {
        .study-layout--toc > .study-layout__grid {
            grid-template-columns: minmax(0, 1fr) var(--ui-toc-width);
        }
    }

    @container study-layout (max-width: 1059.98px) {
        .study-layout__toc {
            display: none;
        }

        .study-layout__bar {
            display: flex;
            margin-right: calc(-1 * var(--ui-gutter));
            padding-right: var(--ui-gutter);
        }

        .study-layout__bar + .study-layout__grid {
            --ui-bar-height: 44px;
        }
    }
}

@media (max-width: 1279.98px) {
    .study-layout--toc {
        --ui-bar-height: 44px;
    }
}
</style>
