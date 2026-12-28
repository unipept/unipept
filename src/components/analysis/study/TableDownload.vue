<template>
    <control-table-download-menu
        :save="format => download(table(), tableFileName(`unipept_${name}`, format), format.separator)"
        label="Download the table"
    />
</template>

<script setup lang="ts">
import type { Table } from "@/components/analysis/study/studyTables";
import ControlTableDownloadMenu from "@/components/shared/controls/ControlTableDownloadMenu.vue";
import useCsvDownload, { tableFileName } from "@/composables/useCsvDownload";

/** The download button of the numbers in a card. The file has all of them, also those on the other pages of a table. */
defineProps<{
    table: () => Table;
    /** The name of the file, without the extension. */
    name: string;
}>();

const { download } = useCsvDownload();
</script>
