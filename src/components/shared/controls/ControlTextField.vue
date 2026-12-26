<template>
    <v-text-field
        :class="['control-field', 'docs-field', { 'control-field--large': large }]"
        density="compact"
        variant="outlined"
        hide-details
    >
        <template
            v-for="(_, name) in $slots"
            #[name]="scope"
        >
            <slot
                :name="name"
                v-bind="scope ?? {}"
            />
        </template>
    </v-text-field>
</template>

<script setup lang="ts">
import "@/styles/docs.css";

/**
 * A text field, such as a search or filter field, with the look of the docs controls and the height of the other
 * controls in its row. Other attributes and the slots go to the Vuetify text field.
 */
defineProps<{
    /** The larger height, for the main field of a page. */
    large?: boolean;
}>();
</script>

<style scoped>
.control-field {
    --v-input-control-height: var(--docs-control-height);
}

.control-field--large {
    --v-input-control-height: var(--docs-control-height-large);
}
</style>
