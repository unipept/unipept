<template>
    <section
        ref="root"
        class="chosen-taxon"
        aria-label="Chosen species or family"
        aria-live="polite"
    >
        <div>
            <p class="ui-label">{{ taxon.kind }}</p>
            <h2 :class="{ 'chosen-taxon__species': taxon.kind === 'species' }">{{ taxon.name }}</h2>
        </div>

        <div class="chosen-taxon__amount">
            <share-strip
                :first="taxon.first"
                :second="taxon.second"
            />
            <share-change
                :averages="taxon.averages"
                :change="taxon.change"
            >
                <template #before>of all microbes, </template>
            </share-change>
        </div>

        <p v-if="taxon.kind === 'species'">
            <template v-if="taxon.familyName">Family {{ taxon.familyName }}.</template>
            {{ plural(taxon.ownPeptides, "peptide matches", "peptides match") }} only this species.
            What it can be: {{ identityText(taxon.ownPeptides).toLowerCase() }}.
        </p>
        <div v-else-if="members.length > 0">
            <h3>Its species</h3>
            <ul>
                <li
                    v-for="{ id, name, averages, change } of members.slice(0, MEMBERS)"
                    :key="id"
                >
                    <em>{{ name }}</em>
                    <span>
                        <change-mark
                            v-if="change?.isClear"
                            :more="change.change > 0"
                        />
                        {{ shareText(averages[0]) }} → {{ shareText(averages[1]) }}
                    </span>
                </li>
            </ul>
            <p
                v-if="members.length > MEMBERS"
                class="chosen-taxon__note"
            >
                and {{ members.length - MEMBERS }} smaller ones
            </p>
        </div>
        <p v-else>We see this family, but not which of its species there are.</p>

        <div class="chosen-taxon__chance">
            <h3>Can it be chance?</h3>
            <template v-if="taxon.change">
                <p>{{ chanceText(taxon.change.pValue) }}</p>
                <p>{{ correctionText(tests, taxon.change.correctedPValue) }}</p>
                <p v-if="!taxon.change.isClear && taxon.change.correctedPValue <= 0.05">
                    It is not clear, because it is less than 1.5 times more or less.
                </p>
            </template>
            <p v-else-if="study.canTest">There is too little of it in both groups to tell.</p>
            <p v-else>We cannot tell. That needs at least three samples in each group.</p>
        </div>
    </section>
</template>

<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from "vue";
import ChangeMark from "@/components/analysis/study/ChangeMark.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import ShareStrip from "@/components/analysis/study/who/ShareStrip.vue";
import type { ShownFamily, ShownSpecies } from "@/components/analysis/study/who/ShownTaxon";
import { chanceText, correctionText, identityText, shareText } from "@/logic/processors/study/ChangeWords";
import { plural } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/** More about the species or family that the user chose. */
const props = defineProps<{
    taxon: ShownSpecies | ShownFamily;
    /** The species of a family, the largest one first. */
    members: ShownSpecies[];
    /** What was tested together with it, for example "4 species". */
    tests: string;
}>();

const study = useStudyStore();

const MEMBERS = 5;

const root = useTemplateRef("root");
watch(() => props.taxon.id, async () => {
    await nextTick();
    // On a narrow screen it is below the tables
    root.value?.scrollIntoView({ block: "nearest" });
});
</script>

<style scoped>
.chosen-taxon {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 14px 16px 16px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
    scroll-margin: calc(var(--v-layout-top, 0px) + 16px) 0 16px;
}

.chosen-taxon h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
    overflow-wrap: anywhere;
}

.chosen-taxon .chosen-taxon__species {
    font-style: italic;
}

.chosen-taxon__amount {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.chosen-taxon__amount :deep(.share-change__shares) {
    font-size: 18px;
    font-weight: 600;
    line-height: 26px;
}

.chosen-taxon__amount :deep(.share-change__words) {
    font-size: 14px;
    line-height: 20px;
}

.chosen-taxon p {
    margin: 0 !important;
    font-size: 14px;
    line-height: 21px;
    text-wrap: pretty;
}

.chosen-taxon .ui-label {
    font-size: 12px;
    line-height: 18px;
}

.chosen-taxon h3 {
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    color: var(--ui-text-strong);
}

.chosen-taxon ul {
    margin: 6px 0 0 !important;
    padding: 0 !important;
    list-style: none;
}

.chosen-taxon li {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 0;
    border-top: 1px solid var(--ui-border);
    font-size: 14px;
    line-height: 19px;
}

.chosen-taxon li > span {
    flex: none;
    white-space: nowrap;
    color: var(--ui-text-strong);
}

.chosen-taxon .chosen-taxon__note {
    font-size: 13px;
    color: var(--ui-text-muted);
}

.chosen-taxon__chance {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px 12px;
    border-radius: 6px;
    background: var(--ui-surface-hover);
}

.chosen-taxon__chance p {
    font-size: 13px;
    line-height: 19px;
}
</style>
