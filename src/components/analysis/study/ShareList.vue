<template>
    <table class="share-list">
        <thead>
            <tr>
                <td />
                <th
                    v-for="name of groups"
                    :key="name"
                    scope="col"
                >
                    {{ name }}
                </th>
            </tr>
        </thead>
        <tbody>
            <tr
                v-for="{ id, name, isSpecies, color, averages, change, note } of shown"
                :key="id"
            >
                <th scope="row">
                    <span class="share-list__name">
                        <color-mark
                            v-if="color"
                            :color="color"
                            small
                        />
                        <change-mark
                            v-if="change?.isClear"
                            :more="change.change > 0"
                        />
                        <taxon-name
                            :name="name"
                            :is-species="isSpecies"
                        />
                    </span>
                    <span
                        v-if="note"
                        class="share-list__note"
                    >{{ note }}</span>
                </th>
                <td
                    v-for="(share, i) of averages"
                    :key="i"
                >
                    {{ shareText(share) }}
                </td>
            </tr>
        </tbody>
    </table>
    <control-pager
        v-if="items.length > ROWS"
        v-model="page"
        class="share-list__pager"
        :total="items.length"
        :size="ROWS"
    />
</template>

<script setup lang="ts">
import { computed } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ColorMark from "@/components/analysis/study/ColorMark.vue";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import ControlPager from "@/components/shared/controls/ControlPager.vue";
import { usePage } from "@/composables/useShownRows";
import { shareText } from "@/logic/processors/study/ChangeWords";
import { changesFirst } from "@/logic/processors/study/StudyParts";
import useStudyStore from "@/store/StudyStore";

/** A list in pages, with the clear changes first. Each has its share in both groups, and a mark when it changes clearly. */
const props = defineProps<{
    items: {
        id: string | number;
        name: string;
        isSpecies?: boolean;
        /** Its colour in the pictures of the page. */
        color?: string;
        averages: [number, number];
        change?: { change: number, isClear: boolean };
        /** A short remark below the name. */
        note?: string;
    }[];
}>();

const ROWS = 5;
const { page, shown } = usePage(computed(() => changesFirst(props.items)), () => ROWS);

const study = useStudyStore();
const groups = computed(() => [study.firstGroup!.name, study.secondGroup!.name]);
</script>

<style scoped>
.share-list {
    width: 100%;
    margin-top: 4px;
    table-layout: fixed;
    border-collapse: collapse;
}

.share-list :is(th, td) {
    padding: 5px 0 5px 6px;
    font-size: 14px !important;
    font-weight: 400;
    line-height: 19px;
    vertical-align: top;
    text-align: right;
    font-variant-numeric: tabular-nums;
}

.share-list tbody tr {
    border-top: 1px solid var(--ui-border);
}

.share-list tbody td {
    white-space: nowrap;
    color: var(--ui-text-strong);
}

.share-list thead th {
    width: 58px;
    font-size: 13px !important;
    vertical-align: bottom;
    overflow-wrap: anywhere;
    color: var(--ui-text-muted);
}

.share-list tbody th {
    padding-left: 0;
    text-align: left;
    overflow-wrap: anywhere;
}

.share-list__name {
    display: flex;
    align-items: baseline;
    gap: 7px;
}

.share-list__note {
    display: block;
    font-size: 13px;
    line-height: 18px;
    color: var(--ui-text-muted);
}

.share-list__pager {
    border-top: 1px solid var(--ui-border);
}
</style>
