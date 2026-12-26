<template>
    <v-row>
        <v-col>
            <ui-callout
                type="info"
                :title="text"
                role="alert"
            >
                <v-progress-linear
                    color="primary"
                    indeterminate
                    rounded
                />
            </ui-callout>
        </v-col>
    </v-row>
</template>

<script setup lang="ts">
import UiCallout from "@/components/shared/UiCallout.vue";

defineProps<{
    text: string
}>();
</script>

<style scoped>

</style>
