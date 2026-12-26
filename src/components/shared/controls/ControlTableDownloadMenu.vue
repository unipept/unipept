<template>
    <control-download-menu
        :choices="() => TABLE_FORMATS"
        :save="save"
        :label="label"
        :attach="attach"
        icon="unipept:table-download"
    />
</template>

<script setup lang="ts">
import ControlDownloadMenu from "@/components/shared/controls/ControlDownloadMenu.vue";
import { TABLE_FORMATS, type TableFormat } from "@/composables/useCsvDownload";

/** A download button with a menu of table formats: comma, semicolon or tab separated. */
withDefaults(defineProps<{
    /** Saves the table in a format. */
    save: (format: TableFormat) => Promise<unknown>;
    label?: string;
    /** The element that holds the menu, such as an element in fullscreen, instead of the body of the page. */
    attach?: Element;
}>(), {
    label: "Download the table",
    attach: undefined
});
</script>
