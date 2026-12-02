<template>
    <div :aria-busy="loading">
        <span
            role="status"
            class="d-sr-only"
        >{{ loading ? `Analysing ${peptide}` : "" }}</span>

        <docs-callout
            v-if="assay.status === AnalysisStatus.Failed"
            type="danger"
            :title="failureMessage.title"
            role="alert"
        >
            <p>{{ failureMessage.text }}</p>
            <details class="spa-report__details">
                <summary>Technical details</summary>
                <pre class="spa-report__error">{{ assay.analysisError }}</pre>
            </details>
            <template #actions>
                <v-btn
                    variant="outlined"
                    prepend-icon="mdi-refresh"
                    @click="assay.analyse()"
                >
                    Try again
                </v-btn>
            </template>
        </docs-callout>

        <div
            v-else-if="loading"
            class="spa-report__loading"
        />

        <docs-callout
            v-else-if="assay.proteins.length === 0"
            class="docs-fade-in"
            type="info"
            :title="`No UniProt entry contains ${peptide}`"
            title-tag="h2"
        >
            <p v-if="tryptic">
                Unipept looks for the exact sequence in all UniProt entries, and only where trypsin can cut it out of the
                protein. Check the sequence for a modification or a missed cleavage.
            </p>
            <p v-else>
                Unipept looks for the exact sequence in all UniProt entries. Check the sequence for a modification.
            </p>
            <template
                v-if="!equateIl || tryptic"
                #actions
            >
                <v-btn
                    v-if="!equateIl"
                    variant="outlined"
                    :to="singlePeptideRoute(peptide, true, tryptic)"
                >
                    Search with I and L equated
                </v-btn>
                <v-btn
                    v-if="tryptic"
                    variant="outlined"
                    :to="singlePeptideRoute(peptide, equateIl, false)"
                >
                    Search without the tryptic restriction
                </v-btn>
            </template>
        </docs-callout>

        <div
            v-else
            class="spa-report docs-fade-in"
        >
            <single-peptide-header :assay="assay" />

            <hr class="spa-report__divider">

            <single-peptide-section
                id="taxonomy"
                title="Taxonomy"
                :result="taxonomyLine"
                :view="taxonomySectionView"
            >
                <template #actions="{ compact }">
                    <control-switch
                        key="switch"
                        v-model="taxonomyView"
                        :items="TAXONOMY_VIEWS"
                        :collapsed="compact"
                        aria-label="View of the taxonomy"
                    />
                    <control-table-download-menu
                        v-if="taxonomyView === 'icicle'"
                        key="download-lineage"
                        label="Download the lineage table"
                        :save="downloadLineage"
                    />
                    <control-image-download-menu
                        key="download-image"
                        :image="() => taxonomyChart?.image"
                        :save="format => saveImage(taxonomyChart?.image, taxonomyView === 'icicle' ? 'icicle' : 'treeview', format)"
                    />
                    <control-icon-button
                        key="reset"
                        icon="mdi-restore"
                        label="Reset the view"
                        @click="taxonomyChart?.reset()"
                    />
                    <control-icon-button
                        key="fullscreen"
                        icon="mdi-fullscreen"
                        label="Fullscreen"
                        @click="taxonomyFullscreen?.toggle()"
                    />
                </template>

                <single-peptide-fullscreen
                    ref="taxonomyFullscreen"
                    title="Taxonomy"
                    :hint="taxonomyView === 'icicle' ? ICICLE_HINT : TREE_HINT"
                >
                    <template #controls="{ attach }">
                        <control-switch
                            v-model="taxonomyView"
                            :items="TAXONOMY_VIEWS"
                            aria-label="View of the taxonomy"
                        />
                        <control-table-download-menu
                            v-if="taxonomyView === 'icicle'"
                            :attach="attach"
                            label="Download the lineage table"
                            :save="downloadLineage"
                        />
                        <control-image-download-menu
                            :attach="attach"
                            :image="() => taxonomyChart?.image"
                            :save="format => saveImage(taxonomyChart?.image, taxonomyView === 'icicle' ? 'icicle' : 'treeview', format)"
                        />
                        <control-icon-button
                            icon="mdi-restore"
                            label="Reset the view"
                            @click="taxonomyChart?.reset()"
                        />
                    </template>
                    <div class="spa-report__chart">
                        <icicle
                            v-if="taxonomyView === 'icicle'"
                            ref="taxonomyChart"
                            :ncbi-root="assay.ncbiTree!"
                            external-controls
                        />
                        <treeview
                            v-else
                            ref="taxonomyChart"
                            :ncbi-root="assay.ncbiTree!"
                            :branch-colors="dataColors"
                            external-controls
                        />
                    </div>
                </single-peptide-fullscreen>

                <template #footer>
                    <template v-if="taxonomyView === 'icicle'">
                        {{ ICICLE_HINT }}
                    </template>
                    <template v-else>
                        {{ TREE_HINT }}
                    </template>
                </template>
            </single-peptide-section>

            <div class="spa-report__group">
                <single-peptide-section
                    id="function"
                    title="Function"
                    :result="functionLine"
                >
                    <div class="spa-report__overview">
                        <div
                            v-for="annotation of annotations"
                            :key="annotation.slug"
                            class="spa-report__overview-line"
                        >
                            <router-link
                                :to="{ query: route.query, hash: `#${annotation.slug}` }"
                                class="docs-link"
                            >
                                {{ annotation.title }}
                            </router-link>
                            <protein-share
                                :count="annotation.annotated"
                                :total="assay.proteins.length"
                            >
                                {{ annotationCounts(annotation.annotated, annotation.rows.length, annotation.term) }}
                            </protein-share>
                        </div>
                    </div>
                </single-peptide-section>

                <single-peptide-section
                    id="go-terms"
                    :result="annotationCounts(annotations[0].annotated, annotations[0].rows.length, annotations[0].term)"
                    title="GO terms"
                    :level="3"
                    :view="goNamespace"
                >
                    <template
                        v-if="annotations[0].rows.length > 0"
                        #actions="{ compact }"
                    >
                        <control-switch
                            key="switch"
                            v-model="goNamespace"
                            :items="goNamespaces.map(namespace => ({ value: namespace.namespace, title: namespace.title, count: namespace.rows.length }))"
                            :collapsed="compact"
                            aria-label="GO namespace"
                        />
                        <control-filter-field
                            key="filter"
                            v-model="goFilter"
                            aria-label="Filter the GO terms"
                        />
                        <control-table-download-menu
                            key="csv"
                            :save="format => downloadTable(annotations[0], goRows, format)"
                        />
                    </template>

                    <p
                        v-if="annotations[0].rows.length === 0"
                        class="spa-report__empty"
                    >
                        {{ annotations[0].line }}.
                    </p>
                    <p
                        v-else-if="selectedGoNamespace.rows.length === 0"
                        class="spa-report__empty"
                    >
                        No matched protein has a GO term for {{ selectedGoNamespace.title.toLowerCase() }}.
                    </p>
                    <div
                        v-else
                        class="spa-report__split"
                    >
                        <p
                            v-if="goRows.length === 0"
                            class="spa-report__empty"
                        >
                            No GO term matches "{{ goFilter }}"
                        </p>
                        <ranked-term-list
                            v-else
                            :terms="goRows"
                        />
                        <single-peptide-go-chart
                            class="spa-report__thumb"
                            :terms="selectedGoNamespace.rows"
                            :namespace="selectedGoNamespace.title"
                            :peptide="assay.peptide"
                        />
                    </div>
                </single-peptide-section>

                <single-peptide-section
                    id="ec-numbers"
                    :result="annotationCounts(annotations[1].annotated, annotations[1].rows.length, annotations[1].term)"
                    title="EC numbers"
                    :level="3"
                    :view="ecView"
                >
                    <template
                        v-if="annotations[1].rows.length > 0"
                        #actions="{ compact }"
                    >
                        <control-switch
                            key="switch"
                            v-model="ecView"
                            :items="EC_VIEWS"
                            :collapsed="compact"
                            aria-label="View of the EC numbers"
                        />
                        <template v-if="ecView === 'table'">
                            <control-filter-field
                                key="filter"
                                v-model="ecFilter"
                                aria-label="Filter the EC numbers"
                            />
                            <control-table-download-menu
                                key="csv"
                                :save="format => downloadTable(annotations[1], ecRows, format)"
                            />
                        </template>
                        <template v-else>
                            <control-image-download-menu
                                key="download-image"
                                :image="() => ecChart?.image"
                                :save="format => saveImage(ecChart?.image, 'treeview', format)"
                            />
                            <control-icon-button
                                key="reset"
                                icon="mdi-restore"
                                label="Reset the view"
                                @click="ecChart?.reset()"
                            />
                            <control-icon-button
                                key="fullscreen"
                                icon="mdi-fullscreen"
                                label="Fullscreen"
                                @click="ecFullscreen?.toggle()"
                            />
                        </template>
                    </template>

                    <p
                        v-if="annotations[1].rows.length === 0"
                        class="spa-report__empty"
                    >
                        {{ annotations[1].line }}.
                    </p>
                    <single-peptide-fullscreen
                        v-else-if="ecView === 'tree'"
                        ref="ecFullscreen"
                        title="EC numbers"
                        :hint="TREE_HINT"
                    >
                        <template #controls="{ attach }">
                            <control-image-download-menu
                                :attach="attach"
                                :image="() => ecChart?.image"
                                :save="format => saveImage(ecChart?.image, 'treeview', format)"
                            />
                            <control-icon-button
                                icon="mdi-restore"
                                label="Reset the view"
                                @click="ecChart?.reset()"
                            />
                        </template>
                        <div class="spa-report__chart">
                            <treeview
                                v-if="ecRoot"
                                ref="ecChart"
                                :ncbi-root="ecRoot"
                                :branch-colors="dataColors"
                                external-controls
                            />
                        </div>
                    </single-peptide-fullscreen>
                    <p
                        v-else-if="ecRows.length === 0"
                        class="spa-report__empty"
                    >
                        No EC number matches "{{ ecFilter }}"
                    </p>
                    <ranked-term-list
                        v-else
                        :terms="ecRows"
                    />

                    <template
                        v-if="annotations[1].rows.length > 0 && ecView === 'tree'"
                        #footer
                    >
                        {{ TREE_HINT }}
                    </template>
                </single-peptide-section>

                <single-peptide-section
                    id="interpro"
                    :result="annotationCounts(annotations[2].annotated, annotations[2].rows.length, annotations[2].term)"
                    title="InterPro"
                    :level="3"
                    :view="iprCategory"
                >
                    <template
                        v-if="annotations[2].rows.length > 0"
                        #actions
                    >
                        <control-select
                            key="category"
                            v-model="iprCategory"
                            :width="240"
                            :items="iprCategories"
                            aria-label="InterPro category"
                        />
                        <control-filter-field
                            key="filter"
                            v-model="iprFilter"
                            aria-label="Filter the InterPro entries"
                        />
                        <control-table-download-menu
                            key="csv"
                            :save="format => downloadTable(annotations[2], iprRows, format)"
                        />
                    </template>

                    <p
                        v-if="annotations[2].rows.length === 0"
                        class="spa-report__empty"
                    >
                        {{ annotations[2].line }}.
                    </p>
                    <p
                        v-else-if="iprRows.length === 0"
                        class="spa-report__empty"
                    >
                        No InterPro entry matches "{{ iprFilter }}"
                    </p>
                    <ranked-term-list
                        v-else
                        :terms="iprRows"
                    />
                </single-peptide-section>
            </div>

            <single-peptide-section
                id="proteins"
                title="Matched proteins"
                :result="proteinLine"
            >
                <template #actions>
                    <control-filter-field
                        key="filter"
                        v-model="proteinFilter"
                        aria-label="Filter the matched proteins"
                    />
                    <control-table-download-menu
                        key="csv"
                        :save="downloadProteins"
                    />
                </template>

                <matched-protein-list
                    ref="proteinList"
                    v-model:filter="proteinFilter"
                    :assay="assay"
                />
            </single-peptide-section>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { useRoute } from "vue-router";
import type { MarkdownHeader } from "virtual:docs-pages";
import usePeptideAnalysisStore from "@/store/PeptideAnalysisStore";
import useOntologyStore from "@/store/OntologyStore";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import SinglePeptideHeader from "@/components/analysis/single/SinglePeptideHeader.vue";
import SinglePeptideSection from "@/components/analysis/single/SinglePeptideSection.vue";
import SinglePeptideFullscreen from "@/components/analysis/single/SinglePeptideFullscreen.vue";
import ControlIconButton from "@/components/shared/ControlIconButton.vue";
import ControlImageDownloadMenu from "@/components/shared/ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "@/components/shared/ControlTableDownloadMenu.vue";
import useSvgDownload from "@/composables/useSvgDownload";
import usePngDownload from "@/composables/usePngDownload";
import type { ImageFormat } from "@/composables/useImageDownload";
import ControlSelect from "@/components/shared/ControlSelect.vue";
import ControlSwitch from "@/components/shared/ControlSwitch.vue";
import ControlFilterField from "@/components/shared/ControlFilterField.vue";
import DocsCallout from "@/components/shared/DocsCallout.vue";
import MatchedProteinList from "@/components/analysis/single/MatchedProteinList.vue";
import Icicle from "@/components/results/taxonomic/Icicle.vue";
import Treeview from "@/components/results/taxonomic/Treeview.vue";
import RankedTermList, { type RankedTerm } from "@/components/analysis/single/RankedTermList.vue";
import ProteinShare from "@/components/results/functional/ProteinShare.vue";
import SinglePeptideGoChart from "@/components/analysis/single/SinglePeptideGoChart.vue";
import useDataColors from "@/composables/useDataColors";
import useEcTreeProcessor from "@/composables/processing/functional/useEcTreeProcessor";
import useCsvDownload, { type TableFormat, tableFileName } from "@/composables/useCsvDownload";
import type CountTable from "@/logic/processors/CountTable";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import { formatNumber } from "@/logic/utils/Formatting";
import { singlePeptideRoute } from "@/logic/utils/PeptideSequence";
import { useSinglePeptideHeaders } from "@/composables/useSinglePeptideHeaders";
import { useSinglePeptideLoading } from "@/composables/useSinglePeptideLoading";
import {
    type AnnotationKind,
    annotationCode,
    annotationCounts,
    annotationSummary,
    annotationUrl,
    interproCategoryName,
    analysisFailure,
    analysisFailureMessage,
    matchesFilter,
    proteinSummary,
    lineageTable,
    taxonomySummary
} from "@/logic/utils/SinglePeptideReport";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";

/** A term of a functional table, with its code as in the data and its namespace. */
interface TermRow extends RankedTerm {
    id: string;
    namespace: string;
}

/** The actions of a chart, which the buttons in the header of its card call. */
interface ChartActions {
    /** The SVG of the chart, for a download. */
    image: SVGSVGElement | undefined;
    reset(): void;
}

/** A visualisation that can fill the screen. */
interface FullscreenActions {
    toggle(): void;
    isFullscreen: boolean;
}

interface Annotation {
    slug: string;
    title: string;
    /** The name of the code column and of the file of the CSV export. */
    column: string;
    file: string;
    /** The singular and the plural of one term. */
    term: [string, string];
    /** The number of matched proteins with at least one annotation of this kind, also as a line. */
    annotated: number;
    line: string;
    rows: TermRow[];
}

const props = defineProps<{
    peptide: string;
    equateIl: boolean;
    /** Only matches at trypsin cleavage sites. */
    tryptic: boolean;
}>();

const assay = usePeptideAnalysisStore(
    crypto.randomUUID(),
    props.peptide,
    {
        equate: props.equateIl,
        filter: false,
        useCrap: false,
        database: ""
    },
    props.tryptic
);

assay.analyse();

const route = useRoute();
const { getNcbiDefinition, getGoDefinition, getEcDefinition, getIprDefinition } = useOntologyStore();
const { download } = useCsvDownload();
const { downloadSvg } = useSvgDownload();
const { downloadPng } = usePngDownload();

/** Saves the SVG of a chart as an SVG or a PNG file with the given name. */
const saveImage = async (image: SVGSVGElement | undefined, filename: string, format: ImageFormat) => {
    if (!image) {
        throw new Error("The chart has no image.");
    }
    if (format.type === "svg") {
        await downloadSvg(image, `${filename}.svg`);
    } else {
        await downloadPng(image, `${filename}.png`, format.scale);
    }
};
const { root: ecRoot, process: processEcTree } = useEcTreeProcessor();

const TAXONOMY_VIEWS: { value: "icicle" | "tree", title: string }[] = [
    { value: "icicle", title: "Icicle" },
    { value: "tree", title: "Tree" }
];

const GO_NAMESPACES = [
    { namespace: GoNamespace.BiologicalProcess, title: "Biological process" },
    { namespace: GoNamespace.CellularComponent, title: "Cellular component" },
    { namespace: GoNamespace.MolecularFunction, title: "Molecular function" }
];

const EC_VIEWS: { value: "table" | "tree", title: string }[] = [
    { value: "table", title: "Table" },
    { value: "tree", title: "Tree" }
];

/** How to use the icicle, on the page and in fullscreen, where Escape leaves fullscreen. */
const ICICLE_HINT = "Click a cell to zoom in. Click the first column or right-click to zoom out.";

const TREE_HINT = "Scroll to zoom and drag to move the tree. Click a node to open or close it. Right-click a node to "
    + "make it the root.";

/** The value of the InterPro select that shows all categories. */
const ALL_IPR_CATEGORIES = "all";

const hasResult = computed(() => assay.status === AnalysisStatus.Finished && assay.proteins.length > 0);
const loading = computed(() => assay.status !== AnalysisStatus.Finished && assay.status !== AnalysisStatus.Failed);
useSinglePeptideLoading(loading);

/** The title and the text of the callout when the analysis failed, by its cause. */
const failureMessage = computed(() => analysisFailureMessage(
    analysisFailure(assay.analysisError, navigator.onLine),
    assay.peptide
));

const peptideData = computed(() => assay.peptideToData?.get(assay.peptide));
const cutoffUsed = computed(() => peptideData.value?.cutoffUsed ?? false);

// Taxonomy

const taxonomyChart = useTemplateRef<ChartActions>("taxonomyChart");

/** The colours of the branches of the trees, the same as those of the icicle. */
const dataColors = useDataColors();
const taxonomyView = ref<"icicle" | "tree">("icicle");
const taxonomyFullscreen = useTemplateRef<FullscreenActions>("taxonomyFullscreen");

/**
 * The view of the taxonomy card, for its transition. In fullscreen it stays, so that a switch between the icicle and
 * the tree there does not replace the element that fills the screen.
 */
const taxonomySectionView = ref(taxonomyView.value);
watch([taxonomyView, () => taxonomyFullscreen.value?.isFullscreen], ([view, fullscreen]) => {
    if (!fullscreen) {
        taxonomySectionView.value = view;
    }
});

const taxonomyLine = computed(() => taxonomySummary(
    assay.proteins.length,
    new Set(assay.proteins.map(protein => protein.taxonId)).size,
    getNcbiDefinition(assay.lca),
    cutoffUsed.value
));

// Function

/**
 * The terms of a functional table, with the number of matched proteins that have the term. The API gives that number
 * per term in the functional data of the peptide. The ontology store is not reactive, and has all definitions only
 * when the analysis is done, so there are no rows before.
 *
 * @param kind The kind of annotation, for the link to the page of a term.
 * @param detail The small text after the code of a term.
 */
const termRows = (
    table: CountTable<string> | undefined,
    proteinCounts: Record<string, number> | undefined,
    definition: (code: string) => FunctionalDefinition<FunctionalNamespace> | undefined,
    kind: AnnotationKind,
    detail?: (namespace: string) => string
): TermRow[] => assay.status !== AnalysisStatus.Finished ? [] : [...(table?.counts.keys() ?? [])]
    .map(id => {
        const namespace = definition(id)?.namespace ?? "Unknown";
        return {
            id,
            code: annotationCode(id),
            name: definition(id)?.name ?? "Unknown",
            namespace,
            detail: detail?.(namespace),
            count: proteinCounts?.[id] ?? 0,
            url: annotationUrl(kind, id)
        };
    })
    .sort((a, b) => b.count - a.count);


const summaryLine = (annotated: number | undefined, item: string) =>
    annotationSummary(annotated ?? 0, assay.proteins.length, item, cutoffUsed.value);

const goNamespaces = computed(() => {
    const rows = termRows(assay.goTable, peptideData.value?.go, getGoDefinition, "go");
    return GO_NAMESPACES.map(namespace => ({
        ...namespace,
        rows: rows.filter(row => row.namespace === namespace.namespace)
    }));
});

const annotations = computed<Annotation[]>(() => [
    {
        slug: "go-terms",
        title: "GO terms",
        column: "go term",
        file: "go",
        term: ["term", "terms"],
        annotated: peptideData.value?.faCounts.go ?? 0,
        line: summaryLine(peptideData.value?.faCounts.go, "a GO term"),
        rows: goNamespaces.value.flatMap(namespace => namespace.rows)
    },
    {
        slug: "ec-numbers",
        title: "EC numbers",
        column: "ec number",
        file: "ec",
        term: ["number", "numbers"],
        annotated: peptideData.value?.faCounts.ec ?? 0,
        line: summaryLine(peptideData.value?.faCounts.ec, "an EC number"),
        rows: termRows(assay.ecTable, peptideData.value?.ec, getEcDefinition, "ec")
    },
    {
        slug: "interpro",
        title: "InterPro",
        column: "ipr entry",
        file: "ipr",
        term: ["entry", "entries"],
        annotated: peptideData.value?.faCounts.ipr ?? 0,
        line: summaryLine(peptideData.value?.faCounts.ipr, "an InterPro entry"),
        rows: termRows(assay.iprTable, peptideData.value?.ipr, getIprDefinition, "ipr", interproCategoryName)
    }
]);

const functionLine = computed(() => summaryLine(peptideData.value?.faCounts.all, "an annotation"));

const chosenGoNamespace = ref<GoNamespace>();
const goNamespace = computed<GoNamespace>({
    get: () => chosenGoNamespace.value
        ?? (goNamespaces.value.find(namespace => namespace.rows.length > 0) ?? goNamespaces.value[0]).namespace,
    set: namespace => chosenGoNamespace.value = namespace
});
const selectedGoNamespace = computed(() => goNamespaces.value.find(namespace => namespace.namespace === goNamespace.value)!);

/** The rows of a table whose code or name contains the filter. */
const filterRows = (rows: TermRow[], filter: string, withNamespace = false) =>
    rows.filter(row => matchesFilter([row.id, row.code, row.name, ...(withNamespace ? [row.namespace] : [])], filter));

const goFilter = ref("");
const goRows = computed(() => filterRows(selectedGoNamespace.value.rows, goFilter.value));

const ecView = ref<"table" | "tree">("table");
const ecChart = useTemplateRef<ChartActions>("ecChart");
const ecFullscreen = useTemplateRef<FullscreenActions>("ecFullscreen");
const ecFilter = ref("");
const ecRows = computed(() => filterRows(annotations.value[1].rows, ecFilter.value));

/**
 * The categories of the InterPro select, as on the metaproteomics pages, with the number of entries of each. A
 * category without entries cannot be selected.
 */
const iprCategory = ref<string>(ALL_IPR_CATEGORIES);
const iprCategories = computed(() => {
    const rows = annotations.value[2].rows;
    const count = (category: string) => rows.filter(row => row.namespace.toLowerCase() === category).length;
    return [
        { title: `All categories (${formatNumber(rows.length)})`, value: ALL_IPR_CATEGORIES },
        ...Object.values(InterproNamespace).map(category => ({
            title: `${interproCategoryName(category, true)} (${formatNumber(count(category))})`,
            value: category,
            disabled: count(category) === 0
        }))
    ];
});
const iprFilter = ref("");
const iprRows = computed(() => filterRows(
    annotations.value[2].rows.filter(row =>
        iprCategory.value === ALL_IPR_CATEGORIES || row.namespace.toLowerCase() === iprCategory.value),
    iprFilter.value,
    true
));

/** Exports the rows of a table as they are on screen, in a format. */
const downloadTable = (annotation: Annotation, rows: TermRow[], format: TableFormat) => {
    const lines = rows.map(row => [row.count.toString(), row.id, row.name]);
    return download(
        [["proteins", annotation.column, "name"], ...lines],
        tableFileName(`unipept_${assay.peptide}_${annotation.file}_table`, format),
        format.separator
    );
};

/**
 * Saves the lineage table: one row per organism of the matched proteins, with the name of its ancestor at each rank.
 */
const downloadLineage = (format: TableFormat) => download(
    lineageTable(assay.proteins.map(protein => protein.taxonId), getNcbiDefinition, Object.values(NcbiRank)),
    tableFileName(`unipept_${assay.peptide}_lineage_table`, format),
    format.separator
);

watch(() => assay.ecTable, table => table && processEcTree(table), { immediate: true });

// The sections are not on the page while the router follows the hash of the URL, so the page follows it once they are.
watch(hasResult, async result => {
    if (result && route.hash) {
        await nextTick();
        document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView();
    }
});

// Matched proteins

const proteinFilter = ref("");
const proteinList = useTemplateRef<{ downloadTable(format: TableFormat): Promise<void> }>("proteinList");

/** Exports the matched proteins of the list in a format. */
const downloadProteins = async (format: TableFormat) => {
    if (!proteinList.value) {
        throw new Error("The list of matched proteins is not on the page.");
    }
    await proteinList.value.downloadTable(format);
};
const proteinLine = computed(() => proteinSummary(assay.proteins.length, cutoffUsed.value));

// On this page

const header = (title: string, slug: string, level: number, children: MarkdownHeader[] = []): MarkdownHeader => ({
    level, title, slug, link: `#${slug}`, children
});

// "On this page" has the headings of the result, and none without a result.
useSinglePeptideHeaders(computed(() => hasResult.value ? [
    header("Taxonomy", "taxonomy", 2),
    header("Function", "function", 2, annotations.value.map(annotation => header(annotation.title, annotation.slug, 3))),
    header("Matched proteins", "proteins", 2)
] : []));
</script>

<style scoped>
.spa-report {
    display: flex;
    flex-direction: column;
    gap: 40px;
}

/* The Function card and the cards of its parts read as one group. */
.spa-report__group {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

/*
 * One line per kind of annotation: the link to its part with the counts below it, and a bar with its share of the
 * matched proteins on the right. The bars of all lines have the same length, at most 240 px.
 */
.spa-report__overview {
    display: grid;
    grid-template-columns: max-content minmax(48px, 240px);
    gap: 10px 16px;
    padding: 12px 16px 14px;
    font-size: 13px;
}

.spa-report__overview-line {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    line-height: 1.35;
}

.spa-report__overview-line > a {
    grid-area: 1 / 1;
}

.spa-report__overview-line :deep(.protein-share__bar) {
    grid-area: 1 / 2 / 3;
}

.spa-report__overview-line :deep(.protein-share__text) {
    grid-area: 2 / 1;
    font-size: 12px;
    color: var(--docs-text-muted);
}

.spa-report__chart {
    height: 500px;
}

.spa-report__empty {
    margin: 0;
    padding: 14px 16px;
    font-size: 14px;
    color: var(--docs-text-muted);
}

/*
 * The table starts at the top. The QuickGO chart is centred on a higher table, and at the top beside a lower one,
 * because a row is as high as its highest cell.
 */
.spa-report__split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 180px;
    gap: 0 16px;
    align-items: start;
    padding-right: 16px;
}

.spa-report__thumb {
    display: flex;
    align-self: center;
    flex-direction: column;
    align-items: center;
    margin: 0;
    padding: 12px 0;
}

/* Between the header and the cards, with the same space above and below it. */
.spa-report__divider {
    margin: -12px 0;
    border: 0;
    border-top: 1px solid var(--docs-border);
}

/* While the peptide is analysed, the search bar shows the progress; this space keeps the footer down. */
.spa-report__loading {
    min-height: 360px;
}

.docs-callout .spa-report__details {
    margin: 16px 0 20px;
}

.spa-report__details summary {
    width: fit-content;
    border-radius: 2px;
    cursor: pointer;
}

.spa-report__details summary:focus-visible {
    outline: 2px solid var(--docs-action);
    outline-offset: 2px;
}

.spa-report__error {
    margin: 8px 0 0;
    padding: 8px 10px;
    border-radius: 4px;
    background: var(--docs-surface);
    font-family: var(--docs-font-mono);
    font-size: 13px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

@media (max-width: 640px) {
    .spa-report__split {
        grid-template-columns: minmax(0, 1fr);
        padding-right: 0;
    }

    .spa-report__thumb {
        justify-self: center;
        width: 100%;
        max-width: 240px;
        padding: 12px 0 16px;
    }
}
</style>
