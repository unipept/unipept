<template>
    <v-menu
        location="bottom end"
        :attach="true"
        transition="ui-fade"
    >
        <template #activator="{ props: activator, isActive }">
            <button
                type="button"
                class="ui-layout__bar-button ui-layout__bar-end ui-layout__bar-toc"
                v-bind="activator"
            >
                On this page
                <v-icon
                    :icon="isActive ? 'mdi-chevron-down' : 'mdi-chevron-right'"
                    size="16"
                />
            </button>
        </template>
        <div class="ui-layout__toc-menu">
            <button
                type="button"
                class="ui-layout__back-to-top"
                @click="scrollToTop"
            >
                Back to top
            </button>
            <page-toc
                :headers="headers"
                :title="false"
            />
        </div>
    </v-menu>
</template>

<script setup lang="ts">
import type { MarkdownHeader } from "virtual:docs-pages";
import PageToc from "@/components/shared/PageToc.vue";
import "@/styles/docs.css";

/** "On this page" as a menu in the bar of the page, for a screen without room for the column. */
defineProps<{
    headers: MarkdownHeader[];
}>();

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
}
</script>
