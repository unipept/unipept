<template>
    <control-text-field
        class="control-filter"
        data-width="220"
        data-min-width="120"
        placeholder="Filter"
        prepend-inner-icon="mdi-magnify"
        single-line
    />
</template>

<script setup lang="ts">
import ControlTextField from "@/components/shared/controls/ControlTextField.vue";

/**
 * A filter field for a table, in the header of its card. Other attributes, such as the model and a label, go to the
 * text field.
 */
</script>

<style scoped>
/* The width and the smallest width are also in the data attributes, for the layout of a header. */
.control-filter {
    flex: 0 1 auto;
    width: 220px;
    min-width: 120px;
}
</style>
