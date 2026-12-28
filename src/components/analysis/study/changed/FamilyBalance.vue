<template>
    <section
        class="family-balance"
        aria-labelledby="per-family"
    >
        <div class="family-balance__text">
            <h2 id="per-family">Per family</h2>
            <p>
                We compare a function with all the protein of its own family. So a family that only becomes more common
                does not count as a change here.
            </p>
        </div>
        <family-bars :families="shown" />
        <button
            v-if="families.length > ROWS"
            type="button"
            class="ui-link family-balance__all"
            @click="showsAll = !showsAll"
        >
            {{ showsAll ? `Show the ${ROWS} families with the most changes` : `Show all ${families.length} families` }}
        </button>
    </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import FamilyBars from "@/components/analysis/study/changed/FamilyBars.vue";
import type { ShownFamilyChanges } from "@/components/analysis/study/changed/ShownChange";

/** For every family how many of its functions go down, and how many go up. */
const props = defineProps<{
    /** The one with the most changes first. */
    families: ShownFamilyChanges[];
}>();

/** The number of families, until the user asks for all of them. */
const ROWS = 6;
const showsAll = ref(false);
const shown = computed(() => showsAll.value ? props.families : props.families.slice(0, ROWS));
</script>

<style scoped>
.family-balance {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 40px;
    padding: 14px 16px;
    border: 1px solid var(--ui-border);
    border-radius: 8px;
    background: var(--ui-surface);
}

.family-balance__text {
    flex: 1 1 260px;
}

.family-balance h2 {
    font-size: 18px;
    font-weight: 600;
    line-height: 24px;
    color: var(--ui-text-strong);
}

.family-balance p {
    max-width: 60ch;
    margin: 4px 0 0 !important;
    font-size: 14px;
    line-height: 21px;
    color: var(--ui-text-muted);
    text-wrap: pretty;
}

.family-balance .family-bars {
    flex: 1 1 300px;
    min-width: 0;
    max-width: 620px;
}

.family-balance__all {
    flex-basis: 100%;
    font-size: 14px;
    text-align: left;
}
</style>
