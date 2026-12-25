<template>
    <v-form
        :class="['spa-search', { 'spa-search--large': large }]"
        @submit.prevent="search"
    >
        <div class="spa-search__row">
            <control-text-field
                v-model.trim="input"
                class="spa-search__sequence"
                :placeholder="large ? 'Peptide sequence, for example VVGLSTLPEIYEK' : 'Peptide sequence'"
                aria-label="Peptide sequence"
                :error-messages="error"
                :large="large"
                prepend-inner-icon="mdi-magnify"
                hide-details="auto"
                spellcheck="false"
                autocomplete="off"
                :autofocus="large"
                :loading="loading"
            >
                <template #loader="{ isActive }">
                    <v-progress-linear
                        v-if="isActive"
                        class="spa-search__progress"
                        color="var(--docs-action)"
                        bg-color="var(--docs-selected)"
                        bg-opacity="1"
                        height="3"
                        indeterminate
                    />
                </template>
            </control-text-field>
            <v-btn
                class="spa-search__submit"
                color="secondary"
                variant="flat"
                type="submit"
                :aria-disabled="loading"
                :ripple="!loading"
            >
                Search
            </v-btn>
        </div>

        <v-chip-group
            :model-value="settings"
            class="spa-search__settings"
            selected-class="spa-search__setting--on"
            multiple
            filter
            column
            @update:model-value="changeSettings"
        >
            <v-tooltip
                v-for="setting of SETTINGS"
                :key="setting.value"
                :text="setting.description"
                location="bottom"
                max-width="320"
            >
                <template #activator="{ props: activator }">
                    <v-chip
                        v-bind="activator"
                        :value="setting.value"
                        role="checkbox"
                        :aria-checked="settings.includes(setting.value)"
                        :aria-disabled="loading"
                        :ripple="!loading"
                        variant="outlined"
                        size="small"
                    >
                        {{ setting.label }}
                    </v-chip>
                </template>
            </v-tooltip>
        </v-chip-group>
    </v-form>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
import ControlTextField from "@/components/shared/controls/ControlTextField.vue";
import usePeptideInput from "@/composables/usePeptideInput";
import { singlePeptideRoute } from "@/logic/utils/PeptideSequence";

type Setting = "equate" | "tryptic";

const SETTINGS: { value: Setting, label: string, description: string }[] = [
    {
        value: "equate",
        label: "Equate I and L",
        description: "Treat isoleucine (I) and leucine (L) as the same amino acid when the peptide is matched to "
            + "UniProt entries."
    },
    {
        value: "tryptic",
        label: "Tryptic matches only",
        description: "Only match the peptide where trypsin can cut it out of a protein: it starts at the start of the "
            + "protein or after K or R, and it ends at the end of the protein or with K or R. Trypsin does not cut "
            + "before P. Without this setting, every occurrence of the sequence in a protein matches."
    }
];

const props = withDefaults(defineProps<{
    /** The peptide of the result that is shown. Empty when no result is shown. */
    sequence?: string;
    equateIl?: boolean;
    tryptic?: boolean;
    /** The wide field of the search page, instead of the field above a result. */
    large?: boolean;
    /** A peptide is analysed: a search does not start. */
    analysing?: boolean;
    /** The field shows the progress, and the search and the settings are disabled. */
    loading?: boolean;
}>(), {
    sequence: "",
    equateIl: true,
    tryptic: false,
    large: false,
    analysing: false,
    loading: false
});

const router = useRouter();

const { input, error, check } = usePeptideInput(props.sequence);
const settings = ref<Setting[]>([]);

const toSettings = (equateIl: boolean, tryptic: boolean): Setting[] =>
    [...(equateIl ? ["equate" as const] : []), ...(tryptic ? ["tryptic" as const] : [])];

watch(() => [props.sequence, props.equateIl, props.tryptic] as const, ([sequence, equateIl, tryptic]) => {
    input.value = sequence;
    settings.value = toSettings(equateIl, tryptic);
}, { immediate: true });

/** A search checks the sequence, and shows the result page only for a valid peptide. No search starts while one runs. */
const search = () => {
    if (props.analysing || !check()) {
        return;
    }

    router.push(singlePeptideRoute(input.value, settings.value.includes("equate"), settings.value.includes("tryptic")));
};

/**
 * A change of the settings analyses the peptide that is shown again. Without a result, it applies to the next search.
 * While the progress shows, the settings stay as they are.
 */
const changeSettings = (selected: Setting[]) => {
    if (props.loading) {
        return;
    }

    settings.value = selected;
    if (props.sequence) {
        router.push(singlePeptideRoute(props.sequence, selected.includes("equate"), selected.includes("tryptic")));
    }
};
</script>

<style scoped>
.spa-search {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.spa-search__row {
    display: flex;
    align-items: flex-start;
    gap: 8px;
}

.spa-search__sequence {
    flex: 1 1 auto;
    min-width: 0;
}

/* A sequence, but not the placeholder, is in capitals and in the monospace font. */
.spa-search__sequence :deep(input:not(:placeholder-shown)) {
    font-family: var(--docs-font-mono);
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

.spa-search--large .spa-search__sequence :deep(input) {
    font-size: 17px;
}

/* As high as the field. */
.spa-search__submit {
    flex: none;
    height: var(--docs-control-height);
    border-radius: var(--docs-control-radius);
    letter-spacing: normal;
    text-transform: none;
}

/*
 * While a peptide is analysed, the Search button is soft amber and the settings are faint, without the overlay of
 * Vuetify. They are not disabled for the browser, so that they keep the focus.
 */
.spa-search__submit[aria-disabled="true"] {
    background: var(--docs-selected) !important;
    color: var(--docs-text-muted) !important;
    box-shadow: none;
    cursor: default;
}

.spa-search__settings :deep(.v-chip[aria-disabled="true"]) {
    opacity: 0.3;
    cursor: default;
}

.spa-search__submit[aria-disabled="true"] :deep(.v-btn__overlay),
.spa-search__settings :deep(.v-chip[aria-disabled="true"] .v-chip__overlay) {
    opacity: 0;
}

.spa-search--large .spa-search__submit {
    height: var(--docs-control-height-large);
}

/* A change between the large and the normal size moves, in the time of the content that folds away around the bar. */
@media (prefers-reduced-motion: no-preference) {
    .spa-search__sequence :deep(.v-field__input) {
        transition: min-height 0.3s ease, font-size 0.3s ease;
    }

    .spa-search__submit {
        transition: height 0.3s ease;
    }
}

/* With reduced motion, the progress is a line that does not move. */
@media (prefers-reduced-motion: reduce) {
    .spa-search__progress :deep(.v-progress-linear__indeterminate) {
        animation: none;
    }
}

.spa-search__settings :deep(.v-chip) {
    color: var(--docs-text-muted);
    border-color: var(--docs-border);
}

.spa-search__settings :deep(.spa-search__setting--on) {
    color: var(--docs-selected-text);
    border-color: var(--docs-selected-border);
    background: var(--docs-selected);
}
</style>
