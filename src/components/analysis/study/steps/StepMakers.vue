<template>
    <div class="step-makers">
        <study-table :min-width="430">
            <thead>
                <tr>
                    <th scope="col">{{ kind === "species" ? "Family and species" : "Family" }}</th>
                    <th scope="col">Part of all microbes</th>
                    <th scope="col">Part of the family itself</th>
                </tr>
            </thead>
            <tbody>
                <tr
                    v-for="{ id, name, color, averages, own, species, others } of shown"
                    :key="id"
                >
                    <th scope="row">
                        <span class="step-makers__family">
                            <span
                                v-if="color"
                                class="step-makers__color"
                                :style="{ background: color }"
                            />
                            {{ name }}
                        </span>
                        <span
                            v-if="kind === 'species' && id !== UNKNOWN"
                            class="study-table__note step-makers__species"
                        >
                            <span
                                v-for="one of species"
                                :key="one.name"
                            >
                                <span
                                    v-if="one.color"
                                    class="step-makers__color"
                                    :style="{ background: one.color }"
                                />
                                <em>{{ one.name }}</em>
                            </span>
                            <span v-if="others > 0">and {{ plural(others, "other", "others") }}</span>
                            <span v-if="species.length === 0">species not known</span>
                        </span>
                    </th>
                    <td>{{ averages.map(shareText).join(" → ") }}</td>
                    <td>
                        <share-change
                            v-if="own"
                            :averages="own.averages"
                            :change="own"
                            compared="peptides"
                        />
                        <span
                            v-else-if="id !== UNKNOWN"
                            class="study-table__note"
                        >{{ notTestedText(id) }}</span>
                    </td>
                </tr>
            </tbody>
        </study-table>
        <control-pager
            v-if="rows.length > ROWS"
            v-model="page"
            class="step-makers__pager"
            :total="rows.length"
            :size="ROWS"
            rows="families"
        />
    </div>
</template>

<script setup lang="ts">
import * as d3 from "d3";
import { computed } from "vue";
import type { MicrobeKind } from "@/components/analysis/study/makers/ShownPathway";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import { isVisible } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import StudyTable from "@/components/analysis/study/StudyTable.vue";
import ControlPager from "@/components/shared/controls/ControlPager.vue";
import { usePage } from "@/composables/useShownRows";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText, shortName } from "@/logic/processors/study/ChangeWords";
import { changesFirst } from "@/logic/processors/study/StudyParts";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/**
 * Who makes an enzyme: a row for every family, with its largest species. For a family there is also the part of its own
 * protein, which only changes when the family itself makes more or less of it.
 */
const props = defineProps<{
    enzyme: ShownEnzyme;
    /** Without species, the families have the colours. */
    kind: MicrobeKind;
    colors: Map<NcbiId, string>;
    nameOf: (id: NcbiId) => string;
    /** The family of a species, or 0. */
    familyOf: (species: NcbiId) => NcbiId;
    /** The families that change too much themselves to say more about their enzymes. */
    leftOut: Set<NcbiId>;
}>();

const study = useStudyStore();

const notTestedText = (family: NcbiId) => {
    if (!study.canTest) {
        return "the groups are too small to test";
    }
    return props.leftOut.has(family) ? "not compared: the family itself changes too much" : "too little to test";
};

/** The id of the row with what comes from an unknown family. */
const UNKNOWN = 0;
/** The number of species of a family that are named. */
const NAMED = 2;

const rows = computed(() => {
    const { averages, families, species, inFamilies } = props.enzyme;
    const own = new Map(inFamilies.map(result => [result.family, result]));
    const perFamily = d3.group(species, ({ microbe }) => props.familyOf(microbe));
    // The clear changes are those of the part of the family itself
    const known = changesFirst(d3.sort(families, ({ averages }) => -Math.max(...averages)).map(({ microbe, averages }) => ({
        microbe, share: averages, averages: own.get(microbe)?.averages ?? averages, change: own.get(microbe)
    }))).map(({ microbe, share }) => {
        const all = perFamily.get(microbe) ?? [];
        return {
            id: microbe,
            name: props.nameOf(microbe),
            color: props.kind === "species" ? undefined : props.colors.get(microbe),
            averages: share,
            own: own.get(microbe),
            species: all.slice(0, NAMED)
                .map(({ microbe }) => ({ name: shortName(props.nameOf(microbe)), color: props.colors.get(microbe) })),
            others: Math.max(0, all.length - NAMED)
        };
    });
    // What is left can come from rounding
    const rest = averages.map((share, group) => share - d3.sum(families, ({ averages }) => averages[group]));
    const unknown = rest.map((share, group) => isVisible(share, averages[group]) ? share : 0) as [number, number];
    return unknown.some(share => share > 0)
        ? [...known, {
            id: UNKNOWN, name: "Unknown family", color: undefined, averages: unknown, own: undefined, species: [], others: 0
        }]
        : known;
});

/** The number of families on a page. */
const ROWS = 3;
const { page, shown } = usePage(rows, () => ROWS);
</script>

<style scoped>
.step-makers :deep(.study-table__scroll) {
    padding: 0;
}

.step-makers thead th {
    padding-top: 0;
}

.step-makers thead th:nth-child(1) {
    width: 42%;
}

.step-makers thead th:nth-child(2) {
    width: 27%;
}

.step-makers :is(th, td) {
    padding-left: 0;
}

.step-makers tbody tr + tr {
    border-top: 1px solid var(--ui-border);
}

.step-makers tbody :is(th, td) {
    font-variant-numeric: tabular-nums;
    color: var(--ui-text-strong);
}

/* Without a triangle the numbers start below the title of the column. */
.step-makers :deep(.share-change__mark:empty) {
    display: none;
}

.step-makers__family {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font-weight: 500;
    overflow-wrap: anywhere;
}

.step-makers__species {
    display: flex;
    flex-wrap: wrap;
    gap: 0 12px;
}

.step-makers__species > span {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
}

.step-makers__color {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 3px;
}

/* On a small screen, the part of the family itself is below its name. */
@container (max-width: 429px) {
    .step-makers :deep(table) {
        min-width: 0 !important;
    }

    .step-makers tr {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 116px;
    }

    .step-makers :is(th, td) {
        padding-right: 4px !important;
        font-size: 13px !important;
    }

    .step-makers :is(thead th, tbody td):nth-child(3) {
        grid-column: 1 / -1;
        padding-top: 0;
    }

    .step-makers tbody td:nth-child(3):not(:empty)::before {
        content: "Part of the family itself: ";
        font-size: 13px;
        color: var(--ui-text-muted);
    }

    .step-makers thead th:nth-child(3),
    .step-makers tbody td:nth-child(3):empty {
        display: none;
    }

    .step-makers thead th:nth-child(-n + 2) {
        width: auto;
    }
}

.step-makers__pager {
    border-top: 1px solid var(--ui-border);
}
</style>
