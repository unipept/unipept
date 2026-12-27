<template>
    <report-card
        id="families"
        title="The families"
        :result="families.length > 1
            ? `One can grow because ${families.length === 2 ? 'the other one shrinks' : 'others shrink'}`
            : undefined"
    >
        <div :class="['families-card', { 'families-card--beside': pair }]">
            <div class="families-card__table">
                <table>
                    <thead v-if="!pair">
                        <tr>
                            <th scope="col">Family</th>
                            <th scope="col">Part of all microbes</th>
                            <th
                                v-if="hasMiddle"
                                scope="col"
                            >
                                Next to the family in the middle
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr
                            v-for="family of shown"
                            :key="family.id"
                        >
                            <th scope="row">
                                <button
                                    type="button"
                                    class="ui-link"
                                    :aria-pressed="family.id === chosen"
                                    @click="chosen = family.id"
                                >
                                    {{ family.name }}
                                </button>
                            </th>
                            <td>
                                <share-change
                                    :averages="family.averages"
                                    :change="family.change"
                                />
                            </td>
                            <td
                                v-if="hasMiddle"
                                class="families-card__middle"
                            >
                                <change-mark
                                    v-if="family.nextToMiddle?.isClear"
                                    :more="family.nextToMiddle.change > 0"
                                />
                                {{ family.nextToMiddle ? middleText(family.nextToMiddle) : "too little to test" }}
                            </td>
                        </tr>
                    </tbody>
                </table>
                <button
                    v-if="families.length > ROWS"
                    type="button"
                    class="ui-link families-card__all"
                    @click="showsAll = !showsAll"
                >
                    {{ showsAll ? `Show the ${ROWS} largest families` : `Show all ${formatNumber(families.length)} families` }}
                </button>
            </div>
            <p v-if="pair">
                <strong>
                    Next to {{ pair.other.name }}, {{ pair.grown.name }} became {{ pair.times }}.
                    That is {{ verdictText(pair.grown.nextToMiddle) }}.
                </strong>
                But did it grow, or did the other one shrink? These numbers cannot tell, because parts always add up to
                100%.
            </p>
            <p v-else-if="hasMiddle">
                Parts always add up to 100%, so a family can also seem to grow because another one shrinks. That is why
                each family is also compared with the one in the middle.
            </p>
        </div>
    </report-card>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import type { ShownFamily } from "@/components/analysis/study/who/ShownTaxon";
import ReportCard from "@/components/shared/ReportCard.vue";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { sizeText, verdictText } from "@/logic/processors/study/ChangeWords";
import { formatNumber } from "@/logic/utils/Formatting";

/** The families of the compared samples, and which of them really grow. */
const props = defineProps<{
    /** The largest one first. */
    families: ShownFamily[];
}>();

/** The id of the chosen family. */
const chosen = defineModel<NcbiId>("chosen");

/** The number of families in the table, until the user asks for all of them. */
const ROWS = 10;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? props.families : props.families.slice(0, ROWS));

const tested = computed(() => props.families.filter(({ nextToMiddle }) => nextToMiddle));

/** Two families have no middle: the one that grew next to the other one. */
const pair = computed(() => {
    if (tested.value.length !== 2) {
        return undefined;
    }
    const [other, grown] = [...tested.value].sort((a, b) => a.nextToMiddle!.change - b.nextToMiddle!.change);
    const size = sizeText(grown.nextToMiddle!.change);
    return { other, grown, times: size.replace("more", "larger") };
});
const hasMiddle = computed(() => tested.value.length > 2);

const middleText = (change: NonNullable<ShownFamily["nextToMiddle"]>) =>
    `${sizeText(change.change)}, ${verdictText(change)}`;
</script>

<style scoped>
.report-card {
    container-type: inline-size;
}

.families-card {
    display: flex;
    flex-direction: column;
    gap: 12px 32px;
    padding: 8px 8px 16px;
}

.families-card__table {
    overflow-x: auto;
}

.families-card table {
    width: 100%;
    border-collapse: collapse;
}

.families-card :is(th, td) {
    padding: 9px 8px;
    font-size: 15px !important;
    font-weight: 400;
    line-height: 20px;
    text-align: left;
}

.families-card thead th {
    font-size: 13px !important;
    font-weight: 600;
    color: var(--ui-text-muted);
}

.families-card tr + tr,
.families-card thead + tbody tr {
    border-top: 1px solid var(--ui-border);
}

.families-card tbody th button {
    font-weight: 500;
    text-align: left;
}

.families-card tbody th button[aria-pressed="true"] {
    color: var(--ui-selected-text);
    text-decoration: underline solid var(--ui-selected-border) 2px;
}

.families-card__middle {
    font-size: 14px !important;
}

.families-card__middle .change-mark {
    margin-right: 4px;
}

.families-card__all {
    margin: 4px 8px;
    font-size: 14px;
}

.families-card p {
    max-width: 80ch;
    margin: 0 8px !important;
    font-size: 15px;
    line-height: 23px;
    text-wrap: pretty;
}

.families-card strong {
    font-weight: 600;
    color: var(--ui-text-strong);
}

@container (min-width: 620px) {
    .families-card--beside {
        flex-direction: row;
        align-items: center;
    }

    .families-card--beside > * {
        flex: 1 1 0;
    }
}
</style>
