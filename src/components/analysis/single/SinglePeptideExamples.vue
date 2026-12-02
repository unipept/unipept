<template>
    <div class="spa-examples">
        <span class="spa-examples__try">Try</span>
        <v-chip
            v-for="example of EXAMPLES"
            :key="example.sequence"
            :to="singlePeptideRoute(example.sequence, true, false)"
            :disabled="disabled"
            variant="outlined"
            size="small"
            class="spa-examples__chip"
        >
            <span class="spa-examples__sequence">{{ example.sequence }}</span>
            <span class="spa-examples__note">{{ example.note }}</span>
        </v-chip>
    </div>
</template>

<script setup lang="ts">
import { singlePeptideRoute } from "@/logic/utils/PeptideSequence";
import "@/styles/docs.css";

defineProps<{
    /** The examples do not start a search, while a peptide is analysed. */
    disabled?: boolean;
}>();

/** Example peptides, each a link to its result. */
const EXAMPLES = [
    { sequence: "VVGLSTLPEIYEK", note: "specific" },
    { sequence: "AALTER", note: "broad" }
];
</script>

<style scoped>
.spa-examples {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
}

.spa-examples__try {
    margin-right: 4px;
    font-size: 13px;
    color: var(--docs-text-muted);
}

.spa-examples__chip {
    border-color: var(--docs-border);
    background: var(--docs-surface);
}

.spa-examples__sequence {
    font-family: var(--docs-font-mono);
    letter-spacing: 0.04em;
    color: var(--docs-text-strong);
}

.spa-examples__note {
    margin-left: 6px;
    color: var(--docs-text-muted);
}
</style>
