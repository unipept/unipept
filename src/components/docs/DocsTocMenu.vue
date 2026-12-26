<template>
    <control-menu
        location="bottom end"
        menu-class="docs-layout__toc-menu"
        :attach="true"
    >
        <template #activator="{ props: activator, open }">
            <button
                type="button"
                class="docs-layout__bar-button docs-layout__bar-end docs-layout__bar-toc"
                v-bind="activator"
            >
                On this page
                <v-icon
                    :icon="open ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                    size="16"
                />
            </button>
        </template>
        <button
            type="button"
            class="docs-layout__back-to-top"
            @click="scrollToTop"
        >
            Back to top
        </button>
        <docs-toc
            :headers="headers"
            :title="false"
        />
    </control-menu>
</template>

<script setup lang="ts">
import type { MarkdownHeader } from "virtual:docs-pages";
import ControlMenu from "@/components/shared/controls/ControlMenu.vue";
import DocsToc from "./DocsToc.vue";

/** "On this page" as a menu in the bar of the page, for a screen without room for the column. */
defineProps<{
    headers: MarkdownHeader[];
}>();

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
}
</script>
