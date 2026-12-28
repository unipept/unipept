<template>
    <tbody :class="{ 'study-table__open': open }">
        <tr
            class="details-row"
            @click="toggleUnlessSelecting"
        >
            <slot />
            <td class="details-row__toggle">
                <details-toggle
                    :open="open"
                    :label="`Details of ${name}`"
                    @click.stop="open = !open"
                />
            </td>
        </tr>
        <tr v-if="open">
            <td :colspan="columns + 1">
                <slot name="details" />
            </td>
        </tr>
    </tbody>
</template>

<script setup lang="ts">
import DetailsToggle from "@/components/analysis/study/DetailsToggle.vue";

/** A row of a table, with an arrow at its end that opens the details below it. A click on the row does the same. */
defineProps<{
    /** The name of the row, for the label of the arrow. */
    name: string;
    /** The number of columns of the table, without the one of the arrow. */
    columns: number;
}>();

const open = defineModel<boolean>("open", { required: true });

/** The end of a selection of text is a click too. */
const toggleUnlessSelecting = () => {
    if (!getSelection()?.toString()) {
        open.value = !open.value;
    }
};
</script>

<style scoped>
.details-row {
    cursor: pointer;
}

.details-row:hover {
    background: var(--ui-surface-hover);
}

.details-row > .details-row__toggle {
    width: 44px;
    padding: 4px 8px 4px 0;
    vertical-align: middle;
    text-align: right;
}
</style>
