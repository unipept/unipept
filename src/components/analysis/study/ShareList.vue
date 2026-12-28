<template>
    <ul class="share-list">
        <li
            v-for="{ id, name, isSpecies, color, averages, change } of items.slice(0, ROWS)"
            :key="id"
        >
            <span
                v-if="color"
                class="share-list__color"
                :style="{ background: color }"
            />
            <component
                :is="isSpecies ? 'em' : 'span'"
                class="share-list__name"
            >
                {{ name }}
            </component>
            <span class="share-list__shares">
                <change-mark
                    v-if="change?.isClear"
                    :more="change.change > 0"
                />
                {{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}
            </span>
        </li>
    </ul>
    <p
        v-if="items.length > ROWS"
        class="share-list__more"
    >
        and {{ items.length - ROWS }} {{ rest }}
    </p>
</template>

<script setup lang="ts">
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import { shareText } from "@/logic/processors/study/ChangeWords";

/** The first few of a list, each with its share in both groups and a mark when it changes clearly. */
defineProps<{
    items: {
        id: string | number;
        name: string;
        isSpecies?: boolean;
        /** Its colour in the pictures of the page. */
        color?: string;
        averages: [number, number];
        change?: { change: number, isClear: boolean };
    }[];
    /** What the others are, for example "smaller ones". */
    rest: string;
}>();

const ROWS = 5;
</script>

<style scoped>
.share-list {
    margin: 6px 0 0 !important;
    padding: 0 !important;
    list-style: none;
}

.share-list li {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    border-top: 1px solid var(--ui-border);
    font-size: 14px;
    line-height: 19px;
}

.share-list__color {
    flex: none;
    width: 10px;
    height: 10px;
    margin-right: -4px;
    border-radius: 3px;
}

.share-list__name {
    flex: 1;
    min-width: 0;
}

.share-list__shares {
    flex: none;
    white-space: nowrap;
    color: var(--ui-text-strong);
}

.share-list__more {
    font-size: 13px !important;
    color: var(--ui-text-muted);
}
</style>
