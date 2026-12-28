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
            {{ taking.length }} of {{ plural(samples.length, "sample", "samples") }}{{
                counted < taking.length ? `, counted as ${counted}` : "" }}
        </div>
        <div class="group-choice__samples">
            <div
                v-for="{ id, name } of samples"
                :key="id"
                :class="['group-choice__sample', { 'group-choice__sample--row': hasSources }]"
            >
                <v-checkbox
                    :model-value="!leftOut.includes(id)"
                    :label="name"
                    color="var(--ui-link)"
                    density="compact"
                    hide-details
                    @update:model-value="takesPart => leftOut = takesPart
                        ? leftOut.filter(other => other !== id)
                        : [...leftOut, id]"
                />
                <control-select
                    v-if="hasSources && !leftOut.includes(id)"
                    :model-value="sources[id] ?? OWN"
                    :items="sourceItems"
                    :width="190"
                    :aria-label="`Person or culture of ${name}`"
                    @update:model-value="chooseSource(id, $event)"
                />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import { plural } from "@/logic/utils/Formatting";
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";

/** One of the two groups of a comparison, which of its samples take part, and which of these belong together. */
const props = defineProps<{
    label: string;
    groups: GroupAnalysisStore[];
    second?: boolean;
    /** Whether the user can choose the person or culture of every sample. */
    hasSources?: boolean;
}>();

const groupId = defineModel<string>("groupId", { required: true });
/** The ids of the samples that do not take part. */
const leftOut = defineModel<string[]>("leftOut", { required: true });

/** The number of the person or culture of the samples that are not the only one of it. */
const sources = defineModel<Record<string, number>>("sources", { required: true });

const samples = computed(() => props.groups.find(({ id }) => id === groupId.value)!.analyses);
const taking = computed(() => samples.value.filter(({ id }) => !leftOut.value.includes(id)));
/** The number of persons and cultures that they come from. */
const counted = computed(() => new Set(taking.value.map(({ id }) => sources.value[id] ?? id)).size);

/** The choice for a sample that is the only one of its person or culture. */
const OWN = 0;
/** The numbers that are in use, and the next one. */
const sourceItems = computed(() => {
    const last = Math.max(0, ...samples.value.map(({ id }) => sources.value[id] ?? 0));
    return [
        { value: OWN, title: "On its own" },
        ...Array.from({ length: last + 1 }, (_, i) => ({ value: i + 1, title: `Person or culture ${i + 1}` }))
    ];
});
const chooseSource = (sample: string, source: number) => {
    const { [sample]: _, ...others } = sources.value;
    sources.value = source === OWN ? others : { ...others, [sample]: source };
};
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

.group-choice__sample {
    flex: none;
    max-width: 100%;
}

.group-choice__sample--row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    min-height: 42px;
}

.group-choice__sample--row > :last-child:not(:first-child) {
    flex: none;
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
