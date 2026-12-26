<template>
    <v-dialog v-model="dialogOpen" max-width="600" persistent>
        <v-unipept-card>
            <v-card-title class="text-headline-small font-weight-bold">
                Confirm Update
            </v-card-title>
            <v-card-text class="pb-0">
                <p>
                    Are you sure you want to update this custom database <strong>{{ databaseName }}</strong>?
                    This action is <b>irreversible</b>.
                </p>
                <ui-callout v-if="amountOfLinkedSamples > 0" type="warning" class="mt-4">
                    <p>
                        Updating this database will trigger a <em>reanalysis</em> of all samples that currently use this database.
                        This reanalysis will be performed using the most recent version of the underlying UniProtKB database.
                    </p>
                </ui-callout>
            </v-card-text>
            <v-card-actions class="justify-end">
                <v-btn variant="text" @click="cancel">Cancel</v-btn>
                <v-btn color="red-darken-2" @click="confirm">Update</v-btn>
            </v-card-actions>
        </v-unipept-card>
    </v-dialog>
</template>

<script setup lang="ts">
import {computed} from 'vue';
import useCustomFilterStore from "@/store/CustomFilterStore";
import UiCallout from "@/components/shared/UiCallout.vue";

const customFilterStore = useCustomFilterStore();

const dialogOpen = defineModel<boolean>();

const props = defineProps<{
    database: string,
    amountOfLinkedSamples: number,
}>();

const emit = defineEmits({
    confirm: () => true,
});

const databaseName = computed(() => customFilterStore.getFilterNameById(props.database));

const cancel = () => {
    dialogOpen.value = false;
};

const confirm = () => {
    emit('confirm');
    dialogOpen.value = false;
};
</script>

<style scoped>
p {
    margin-bottom: 1em;
}
</style>
