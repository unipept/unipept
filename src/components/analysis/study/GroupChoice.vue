<template>
    <div
        class="group-choice"
        role="group"
        :aria-label="label"
    >
        <div class="group-choice__title">{{ title }}</div>
        <div class="group-choice__row">
            <group-mark :second="second" />
            <control-select
                v-model="groupId"
                :items="groups.map(({ id, name }) => ({ title: name, value: id }))"
                :aria-label="label"
            />
        </div>
        <div class="group-choice__note">{{ note }}</div>
    </div>
</template>

<script setup lang="ts">
import GroupMark from "@/components/analysis/study/GroupMark.vue";
import ControlSelect from "@/components/shared/controls/ControlSelect.vue";
import type { GroupAnalysisStore } from "@/store/GroupAnalysisStore";

/** One of the two groups of a comparison. */
defineProps<{
    title: string;
    label: string;
    groups: GroupAnalysisStore[];
    /** The number of samples. */
    note: string;
    second?: boolean;
}>();

/** The id of the group. */
const groupId = defineModel<string>({ required: true });
</script>

<style scoped>
.group-choice {
    min-width: 0;
}

.group-choice__title {
    margin-bottom: 6px;
    font-size: 15px;
    font-weight: 600;
    line-height: 22px;
    color: var(--ui-text-strong);
}

.group-choice__row {
    display: flex;
    align-items: center;
    gap: 10px;
}

/* Below the name of the group, after its mark. */
.group-choice__note {
    margin: 6px 0 0 24px;
    font-size: 13px;
    color: var(--ui-text-muted);
}
</style>
