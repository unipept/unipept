<template>
    <div
        class="sample-choice"
        role="group"
        :aria-label="`Samples of ${group.name}`"
    >
        <div class="sample-choice__title">
            <group-mark :second="second" /> {{ group.name }}
        </div>
        <div :class="['sample-choice__samples', { 'sample-choice__samples--rows': hasSources }]">
            <div
                v-for="{ id, name } of group.analyses"
                :key="id"
                class="sample-choice__sample"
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
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";

/** Which samples of a group take part in the comparison, and which of these belong together. */
const props = defineProps<{
    group: GroupAnalysisStore;
    second?: boolean;
    /** Whether the user can choose the person or culture of every sample. */
    hasSources?: boolean;
}>();

/** The ids of the samples that do not take part. */
const leftOut = defineModel<string[]>("leftOut", { required: true });

/** The number of the person or culture of the samples that are not the only one of it. */
const sources = defineModel<Record<string, number>>("sources", { required: true });

/** The choice for a sample that is the only one of its person or culture. */
const OWN = 0;
/** The numbers that are in use, and the next one. */
const sourceItems = computed(() => {
    const last = Math.max(0, ...props.group.analyses.map(({ id }) => sources.value[id] ?? 0));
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
.sample-choice {
    min-width: 0;
}

.sample-choice__title {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 4px;
    font-weight: 600;
    color: var(--ui-text-strong);
}

.sample-choice__samples {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 0 12px;
    margin-left: -7px;
}

.sample-choice__samples--rows {
    grid-template-columns: minmax(0, 1fr);
}

.sample-choice__samples--rows > .sample-choice__sample {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 42px;
}

.sample-choice__sample > .control-select-box {
    flex: none;
}

.sample-choice__samples :deep(.v-selection-control) {
    --v-selection-control-size: 32px;
    min-height: 32px;
}
</style>
