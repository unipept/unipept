<template>
    <div
        class="group-choice"
        role="group"
        :aria-label="label"
    >
        <div class="group-choice__label">{{ label }}</div>
        <div class="group-choice__row">
            <group-mark :second="second" />
            <control-select
                v-model="groupId"
                :items="groups.map(({ id, name }) => ({ title: name, value: id }))"
                :aria-label="label"
            />
        </div>
        <div class="group-choice__label">
            {{ taking }} of {{ plural(samples.length, "sample", "samples") }}
        </div>
        <div class="group-choice__samples">
            <v-checkbox
                v-for="{ id, name } of samples"
                :key="id"
                :model-value="!leftOut.includes(id)"
                :label="name"
                color="var(--ui-link)"
                density="compact"
                hide-details
                @update:model-value="takesPart => leftOut = takesPart
                    ? leftOut.filter(other => other !== id)
                    : [...leftOut, id]"
            />
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import { plural } from "@/logic/utils/Formatting";
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";

/** One of the two groups of a comparison, and which of its samples take part. */
const props = defineProps<{
    label: string;
    groups: GroupAnalysisStore[];
    second?: boolean;
}>();

const groupId = defineModel<string>("groupId", { required: true });
/** The ids of the samples that do not take part. */
const leftOut = defineModel<string[]>("leftOut", { required: true });

const samples = computed(() => props.groups.find(({ id }) => id === groupId.value)!.analyses);
const taking = computed(() => samples.value.filter(({ id }) => !leftOut.value.includes(id)).length);
</script>

<style scoped>
.group-choice {
    min-width: 0;
}

.group-choice__label {
    margin-bottom: 4px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ui-text-muted);
}

.group-choice__row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 14px;
}

.group-choice__samples {
    display: flex;
    flex-wrap: wrap;
    gap: 0 20px;
    /* Five rows and a half, so that the button below stays on the screen, and that there is more is visible. */
    max-height: 176px;
    margin-left: -7px;
    overflow-y: auto;
}

.group-choice__samples > * {
    flex: none;
    max-width: 100%;
}

.group-choice__samples :deep(.v-selection-control) {
    --v-selection-control-size: 32px;
    min-height: 32px;
}

.group-choice__samples :deep(.v-label) {
    font-size: 14px;
    color: var(--ui-text);
    opacity: 1;
    overflow-wrap: anywhere;
}
</style>
