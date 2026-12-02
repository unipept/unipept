<template>
    <div :class="['spa-fact', { 'spa-fact--wide': wide }]">
        <dt :id="labelId">
            {{ label }}
        </dt>
        <dd>
            <slot />
        </dd>
    </div>
</template>

<script setup lang="ts">
/**
 * One fact in a list of facts (a dl), such as those in the header of a single peptide: a small upper-case label and
 * the value below it. A wide fact takes a row of its own and has no font of
 * its own, for content such as the lineage strip, which starts at the same distance below its label as the text of a
 * value.
 */
withDefaults(defineProps<{
    label: string;
    /** The id of the label, for content that names itself after it. */
    labelId?: string;
    wide?: boolean;
}>(), {
    labelId: undefined,
    wide: false
});
</script>

<style scoped>
.spa-fact dt {
    font-size: 12px;
    font-weight: 600;
    line-height: 18px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--docs-text-muted);
}

.spa-fact dd {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--docs-text-strong);
    font-variant-numeric: tabular-nums;
}

.spa-fact--wide {
    flex-basis: 100%;
}

/* The text of a value starts 6 px below the top of its line, so wide content starts as far below its label. */
.spa-fact--wide dd {
    margin-top: 6px;
    font-size: inherit;
    font-weight: inherit;
    line-height: inherit;
}
</style>
