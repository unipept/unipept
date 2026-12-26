<template>
    <control-menu
        location="bottom end"
        menu-class="ui-layout__toc-menu"
        :attach="true"
    >
        <template #activator="{ props: activator, open }">
            <button
                type="button"
                class="ui-layout__bar-button ui-layout__bar-end ui-layout__bar-toc"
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
            class="ui-layout__back-to-top"
            @click="scrollToTop"
        >
            Back to top
        </button>
        <page-toc
            :headers="headers"
            :title="false"
        />
    </control-menu>
</template>

<script setup lang="ts">
import type { MarkdownHeader } from "virtual:docs-pages";
import ControlMenu from "@/components/shared/controls/ControlMenu.vue";
import PageToc from "@/components/shared/PageToc.vue";

/** "On this page" as a menu in the bar of the page, for a screen without room for the column. */
defineProps<{
    headers: MarkdownHeader[];
}>();

function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
}
</script>
