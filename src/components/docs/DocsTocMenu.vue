<template>
    <v-menu
        location="bottom end"
        :attach="true"
        transition="docs-fade"
    >
        <template #activator="{ props: activator, isActive }">
            <button
                type="button"
                class="docs-layout__bar-button docs-layout__bar-end docs-layout__bar-toc"
                v-bind="activator"
            >
                On this page
                <v-icon
                    :icon="isActive ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                    size="16"
                />
            </button>
        </template>
        <div class="docs-layout__toc-menu">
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
        </div>
    </v-menu>
</template>

<script setup lang="ts">
import type { MarkdownHeader } from "virtual:docs-pages";
import DocsToc from "./DocsToc.vue";
import "@/styles/docs.css";

/** "On this page" as a menu in the bar of the page, for a screen without room for the column. */
defineProps<{
    headers: MarkdownHeader[];
}>();

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
}
</script>
