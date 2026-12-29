<template>
    <table class="pathway-makers">
        <thead>
            <tr>
                <td />
                <th
                    v-for="{ id, name } of columns"
                    :key="id"
                    scope="col"
                    :title="name"
                >
                    <taxon-name
                        :text="shortName(name)"
                        :is-species="kind === 'species'"
                    />
                </th>
                <th
                    v-if="table.hasRest"
                    scope="col"
                >
                    {{ REST }}
                </th>
            </tr>
        </thead>
        <tbody>
            <tr
                v-for="{ pathway, parts } of table.rows"
                :key="pathway.key"
            >
                <th scope="row">{{ pathway.name }}</th>
                <td
                    v-for="(part, i) of parts"
                    :key="i"
                    :title="partText(part, study.canTest)"
                >
                    <maker-discs v-bind="part" />
                </td>
            </tr>
        </tbody>
    </table>
</template>

<script setup lang="ts">
import { computed } from "vue";
import MakerDiscs from "@/components/analysis/study/makers/MakerDiscs.vue";
import { mainMakers, makerRows, partText, REST } from "@/components/analysis/study/makers/ShownPathway";
import type { ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import TaxonName from "@/components/analysis/study/TaxonName.vue";
import type { MicrobeKind, ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import { shortName } from "@/logic/processors/study/ChangeWords";
import useStudyStore from "@/store/StudyStore";

/** Who makes the first few pathways, for the largest species or families. */
const props = defineProps<{
    pathways: ShownPathway[];
    kind: MicrobeKind;
    /** The species or families, the largest one first. */
    microbes: ShownTaxon[];
}>();

const study = useStudyStore();

const ROWS = 3;
const COLUMNS = 3;
const rows = computed(() => props.pathways.slice(0, ROWS));
const columns = computed(() => mainMakers(rows.value, props.kind, props.microbes).slice(0, COLUMNS));
const table = computed(() => makerRows(rows.value, props.kind, columns.value));
</script>

<style scoped>
.pathway-makers {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
}

.pathway-makers tbody tr + tr {
    border-top: 1px solid var(--ui-border);
}

.pathway-makers :is(th, td) {
    padding: 2px 4px 2px 0;
    font-size: 14px !important;
    font-weight: 500;
    line-height: 18px;
    text-align: left;
}

.pathway-makers tr > :first-child {
    width: 32%;
}

.pathway-makers thead th,
.pathway-makers tbody td {
    text-align: center;
}

.pathway-makers thead th {
    font-size: 13px !important;
    font-weight: 400;
    vertical-align: bottom;
    overflow: hidden;
    text-overflow: ellipsis;
}
</style>
