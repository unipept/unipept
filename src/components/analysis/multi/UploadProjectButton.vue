<template>
    <div>
        <file-upload-button
            variant="tonal"
            color="primary"
            text="Open project"
            prepend-icon="mdi-folder-open-outline"
            accept=".unipept"
            :multiple="false"
            @upload="openUploadDialog"
        />

        <v-dialog
            v-model="uploadDialogOpen"
            max-width="600"
            persistent
            @keydown.enter="() => projectName && openProject()"
        >
            <v-unipept-card>
                <v-card-title class="text-headline-small font-weight-bold">
                    Upload project
                </v-card-title>

                <v-card-text class="pb-0">
                    <ui-callout
                        v-if="projectExists(projectName)"
                        class="mb-4"
                        type="warning"
                        role="alert"
                    >
                        <p>
                            A project with the name <b>{{ projectName }}</b> already exists. You can either overwrite the
                            existing project or choose a different name.
                        </p>
                    </ui-callout>

                    <v-text-field
                        v-model="projectName"
                        label="Project name"
                        variant="outlined"
                        color="primary"
                        placeholder="Enter a name for your project"
                        :rules="[
                            v => !!v || 'Project name is required'
                        ]"
                    />
                </v-card-text>

                <v-card-actions class="justify-end">
                    <v-btn variant="text" @click="cancel">Cancel</v-btn>
                    <v-btn
                        color="primary"
                        text="Upload project"
                        :disabled="!projectName"
                        @click="openProject"
                    />
                </v-card-actions>
            </v-unipept-card>
        </v-dialog>
    </div>
</template>

<script setup lang="ts">
import FileUploadButton from "@/components/filesystem/FileUploadButton.vue";
import {ref} from "vue";
import UiCallout from "@/components/shared/UiCallout.vue";

const props = defineProps<{
    projects: { name: string, lastAccessed: Date }[],
    loading: boolean
}>();

const emits = defineEmits<{
    (e: 'project:upload', projectName: string, file: File): void
}>();

const uploadDialogOpen = ref(false);

const projectName = ref('');
const openProjectFile = ref<File | null>(null);

const projectExists = (name: string) => {
    return props.projects.some(project => project.name === name);
};

const cancel = () => {
    uploadDialogOpen.value = false;
    projectName.value = '';
};

const openUploadDialog = (file: File) => {
    openProjectFile.value = file;
    projectName.value = file.name.slice(0, -8);
    uploadDialogOpen.value = true;
};

const openProject = () => {
    uploadDialogOpen.value = false;
    emits('project:upload', projectName.value, openProjectFile.value!);
    openProjectFile.value = null;
    projectName.value = '';
};
</script>

<style scoped>

</style>
