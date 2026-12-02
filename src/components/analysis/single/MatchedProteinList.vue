<template>
    <p
        v-if="filter && filteredProteins.length === 0"
        class="matched-proteins__empty"
    >
        No UniProt entry matches "{{ filter }}"
    </p>
    <div
        v-else
        class="matched-proteins"
    >
        <ul class="docs-rows">
            <li
                v-for="protein of page"
                :key="protein.id"
                :class="{ 'matched-proteins--open': isOpen(protein.id) }"
            >
                <div class="docs-row matched-proteins__row">
                    <div class="docs-row__name matched-proteins__name">
                        <strong>{{ protein.name }}</strong>
                        <span class="docs-row__meta">
                            <a
                                :href="`https://www.uniprot.org/uniprot/${protein.id}`"
                                class="docs-link docs-row__code"
                                target="_blank"
                                rel="noreferrer"
                            >{{ protein.id }}</a>
                            <template v-if="protein.organism">
                                · <i>{{ protein.organism }}</i>
                            </template>
                        </span>
                    </div>
                    <span class="matched-proteins__tags">
                        <span
                            v-for="kind of KINDS"
                            :key="kind.key"
                            :class="['matched-proteins__tag', `matched-proteins--${kind.key}`, {
                                'matched-proteins__tag--none': protein.annotations[kind.key].length === 0
                            }]"
                            role="img"
                            :title="tagLabel(kind, protein.annotations[kind.key].length)"
                            :aria-label="tagLabel(kind, protein.annotations[kind.key].length)"
                        >
                            {{ kind.tag }}{{ protein.annotations[kind.key].length > 0 ? ` ${protein.annotations[kind.key].length}` : "" }}
                        </span>
                    </span>
                    <v-btn
                        class="matched-proteins__toggle"
                        variant="text"
                        icon
                        size="small"
                        :aria-expanded="isOpen(protein.id)"
                        :aria-controls="panelId(protein.id)"
                        :aria-label="`Annotations of ${protein.id}`"
                        @click="toggle(protein.id)"
                    >
                        <v-icon
                            :icon="isOpen(protein.id) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
                            size="20"
                        />
                    </v-btn>
                </div>

                <div
                    v-if="isOpen(protein.id)"
                    :id="panelId(protein.id)"
                    class="matched-proteins__details"
                >
                    <section
                        v-for="kind of KINDS"
                        :key="kind.key"
                        :class="`matched-proteins--${kind.key}`"
                    >
                        <h3 class="matched-proteins__label">
                            {{ kind.title }}
                        </h3>
                        <ul
                            v-if="protein.annotations[kind.key].length > 0"
                            class="matched-proteins__annotations"
                        >
                            <li
                                v-for="annotation of shownAnnotations(protein, kind.key)"
                                :key="annotation.code"
                            >
                                <a
                                    :href="annotationUrl(kind.key, annotation.code)"
                                    class="docs-link docs-row__code"
                                    target="_blank"
                                    rel="noreferrer"
                                >{{ annotationCode(annotation.code) }}</a>
                                {{ annotation.name }}
                                <span
                                    v-if="annotation.namespace || proteinCount(kind.key, annotation.code) !== undefined"
                                    class="docs-row__meta matched-proteins__share"
                                >
                                    {{ [
                                        annotation.namespace,
                                        proteinCount(kind.key, annotation.code)
                                    ].filter(part => part !== undefined).join(" · ") }}
                                </span>
                            </li>
                        </ul>
                        <div
                            v-else
                            class="docs-row__meta"
                        >
                            None
                        </div>
                        <button
                            v-if="protein.annotations[kind.key].length > SHOWN_ANNOTATIONS"
                            type="button"
                            class="docs-link matched-proteins__more"
                            :aria-expanded="showsAll(protein.id, kind.key)"
                            @click="toggleAll(protein.id, kind.key)"
                        >
                            {{ showsAll(protein.id, kind.key)
                                ? "Show fewer"
                                : `Show ${formatNumber(protein.annotations[kind.key].length - SHOWN_ANNOTATIONS)} more` }}
                        </button>
                    </section>
                </div>
            </li>
        </ul>
        <control-pager
            v-if="filteredProteins.length > PAGE_SIZE"
            v-model="current"
            class="docs-rows__pager"
            :total="filteredProteins.length"
            :size="PAGE_SIZE"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";
import { PeptideAnalysisStore } from "@/store/PeptideAnalysisStore";
import useOntologyStore from "@/store/OntologyStore";
import ControlPager from "@/components/shared/ControlPager.vue";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";
import { formatNumber } from "@/logic/utils/Formatting";
import {
    type AnnotationKind,
    annotationCode,
    annotationReferences,
    annotationUrl,
    byAnnotationCount,
    interproCategoryName,
    matchesFilter,
    proteinTable
} from "@/logic/utils/SinglePeptideReport";
import useCsvDownload, { type TableFormat, tableFileName } from "@/composables/useCsvDownload";
import "@/styles/docs.css";

/**
 * An annotation of a protein, with its code as in the data and its namespace in lower case. Without a definition in
 * the ontology, the annotation has only its code. The tags count all references of a protein, also those without a
 * definition.
 */
interface Annotation {
    code: string;
    name?: string;
    namespace?: string;
}

interface MatchedProtein {
    id: string;
    name: string;
    organism: string;
    taxonId: number;
    annotations: Record<AnnotationKind, Annotation[]>;
}

/**
 * The matched proteins of a single peptide, five per page, with the most annotations first and otherwise in the order
 * of the API. Each row has the name, the UniProt ID and the organism of the protein, a tag per kind of annotation with
 * the number of annotations, and a button that opens the annotations of the protein below the row: for each
 * annotation its code, its name, and the number of matched proteins with it. An open row shows the first five
 * annotations of each kind, those of the most matched proteins first, and the others on request.
 */
const props = defineProps<{
    assay: PeptideAnalysisStore;
}>();

/** The text that the rows must contain. The parent shows the field. */
const filter = defineModel<string>("filter", { default: "" });

const PAGE_SIZE = 5;
/** The number of annotations of each kind in an open row before "Show more". */
const SHOWN_ANNOTATIONS = 5;

const KINDS: { key: AnnotationKind, tag: string, title: string, one: string, many: string }[] = [
    { key: "go", tag: "GO", title: "GO terms", one: "GO term", many: "GO terms" },
    { key: "ec", tag: "EC", title: "EC numbers", one: "EC number", many: "EC numbers" },
    { key: "ipr", tag: "IPR", title: "InterPro", one: "InterPro entry", many: "InterPro entries" }
];

const { getNcbiDefinition, getGoDefinition, getEcDefinition, getIprDefinition } = useOntologyStore();

/**
 * The number of matched proteins with each annotation, per kind. The functional data of the peptide decodes these
 * on each read, so the list reads them once.
 */
const proteinCounts = computed<Record<AnnotationKind, Record<string, number>>>(() => {
    const data = props.assay.peptideToData?.get(props.assay.peptide);
    return { go: data?.go ?? {}, ec: data?.ec ?? {}, ipr: data?.ipr ?? {} };
});

/** The annotations of a protein of one kind, those of the most matched proteins first. */
const annotations = (
    kind: AnnotationKind,
    codes: string[],
    definition: (code: string) => FunctionalDefinition<FunctionalNamespace> | undefined
): Annotation[] => {
    const counts = proteinCounts.value[kind];
    return codes
        .map(code => {
            const found = definition(code);
            return {
                code,
                name: found?.name,
                namespace: found?.namespace ? interproCategoryName(found.namespace) : undefined
            };
        })
        .sort((a, b) => (counts[b.code] ?? 0) - (counts[a.code] ?? 0));
};

/** The ontology store is not reactive, and has all definitions when the report shows this list. */
const proteins = computed<MatchedProtein[]>(() => byAnnotationCount(props.assay.proteins.map(protein => ({
    id: protein.id,
    name: protein.name,
    organism: getNcbiDefinition(protein.taxonId)?.name ?? "",
    taxonId: protein.taxonId,
    annotations: {
        go: annotations("go", annotationReferences("GO", protein.goReferences), getGoDefinition),
        ec: annotations("ec", annotationReferences("EC", protein.ecReferences), getEcDefinition),
        ipr: annotations("ipr", annotationReferences("IPR", protein.interproReferences), getIprDefinition)
    }
}))));

/**
 * The number of matched proteins with an annotation, for example "212 of 10 000 proteins", or undefined for an
 * annotation that is not in the functional data of the peptide.
 */
const proteinCount = (kind: AnnotationKind, code: string) => {
    const count = proteinCounts.value[kind][code];
    return count === undefined ? undefined : `${formatNumber(count)} of ${formatNumber(props.assay.proteins.length)} proteins`;
};

/** The proteins whose ID, name, organism or the code or name of an annotation contains the filter. */
const filteredProteins = computed(() => proteins.value.filter(protein => matchesFilter([
    protein.id,
    protein.name,
    protein.organism,
    ...Object.values(protein.annotations).flat().flatMap(annotation => [annotation.code, annotation.name ?? ""])
], filter.value)));

const { download } = useCsvDownload();

/** Saves the proteins of the filter, of all pages, in the order of the list, as a table in a format. */
const downloadTable = (format: TableFormat) => download(
    proteinTable(filteredProteins.value),
    tableFileName(`unipept_${props.assay.peptide}_proteins_table`, format),
    format.separator
);

defineExpose({ downloadTable });

const current = ref(1);
const page = computed(() => filteredProteins.value.slice((current.value - 1) * PAGE_SIZE, current.value * PAGE_SIZE));

// Another filter starts at the first page.
watch(filter, () => current.value = 1);

const opened = ref<string[]>([]);
const isOpen = (id: string) => opened.value.includes(id);

/** The kinds of the open rows that show all their annotations, each as the ID of the protein and the kind. */
const allShown = ref<string[]>([]);
const showsAll = (id: string, kind: AnnotationKind) => allShown.value.includes(`${id} ${kind}`);
const toggleAll = (id: string, kind: AnnotationKind) => allShown.value = showsAll(id, kind)
    ? allShown.value.filter(key => key !== `${id} ${kind}`)
    : [...allShown.value, `${id} ${kind}`];

/** Opens or closes a row. A row that closes shows the first annotations of each kind again when it opens. */
const toggle = (id: string) => {
    if (isOpen(id)) {
        opened.value = opened.value.filter(open => open !== id);
        allShown.value = allShown.value.filter(key => !key.startsWith(`${id} `));
    } else {
        opened.value = [...opened.value, id];
    }
};

/** The annotations of one kind in an open row: the first ones, or all of them on request. */
const shownAnnotations = (protein: MatchedProtein, kind: AnnotationKind) => showsAll(protein.id, kind)
    ? protein.annotations[kind]
    : protein.annotations[kind].slice(0, SHOWN_ANNOTATIONS);

const baseId = useId();
const panelId = (id: string) => `${baseId}-${id}`;

/** The text of a tag, for example "4 GO terms" or "No EC numbers". */
const tagLabel = (kind: typeof KINDS[number], count: number) =>
    count === 0 ? `No ${kind.many}` : `${formatNumber(count)} ${count === 1 ? kind.one : kind.many}`;
</script>

<style scoped>
.matched-proteins {
    container-type: inline-size;
}

.matched-proteins__empty {
    margin: 0;
    padding: 14px 16px 16px;
    font-size: 14px;
    color: var(--docs-text-muted);
}

.matched-proteins__row {
    grid-template-columns: minmax(0, 1fr) max-content max-content;
}

.matched-proteins--open > .matched-proteins__row {
    background: var(--docs-surface-hover);
}

.matched-proteins--go {
    --kind: var(--docs-go);
}

.matched-proteins--ec {
    --kind: var(--docs-ec);
}

.matched-proteins--ipr {
    --kind: var(--docs-ipr);
}

.matched-proteins__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

/* A tag per kind of annotation: a dot in the colour of the kind and the number. A kind without annotations is dashed. */
.matched-proteins__tag {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 7px;
    border: 1px solid var(--docs-border);
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    white-space: nowrap;
    color: var(--docs-text);
    font-variant-numeric: tabular-nums;
}

.matched-proteins__tag::before,
.matched-proteins__label::before {
    content: "";
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--kind);
}

.matched-proteins__tag--none {
    border-style: dashed;
    color: var(--docs-text-muted);
    opacity: 0.55;
}

.matched-proteins__tag--none::before {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--docs-text-muted);
}

.matched-proteins__toggle {
    color: var(--docs-text-muted);
}

/* The annotations of an open row: a column per kind, on the grey ground. */
.matched-proteins__details {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px 20px;
    padding: 12px 16px 16px;
    border-top: 1px solid var(--docs-border);
    background: var(--docs-surface-hover);
    font-size: 13px;
    line-height: 1.35;
    color: var(--docs-text-strong);
}

.matched-proteins__label {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--docs-text-muted);
}

.matched-proteins__annotations {
    margin: 0;
    padding: 0;
    list-style: none;
    overflow-wrap: anywhere;
}

.matched-proteins__annotations > li {
    padding: 3px 0;
    font-size: inherit;
}

.matched-proteins__share {
    display: block;
}

.matched-proteins__more {
    margin-top: 4px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
}

/* The tags below the name, and the annotations of an open row in one column. */
@container (max-width: 480px) {
    .matched-proteins__row {
        grid-template-columns: minmax(0, 1fr) max-content;
    }

    .matched-proteins__name {
        grid-area: 1 / 1;
    }

    .matched-proteins__tags {
        grid-area: 2 / 1;
    }

    .matched-proteins__toggle {
        grid-area: 1 / 2 / 3;
    }
}

@container (max-width: 640px) {
    .matched-proteins__details {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
