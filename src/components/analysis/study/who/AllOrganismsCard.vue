<template>
    <report-card
        id="all-organisms"
        title="All organisms"
        result="Part of the whole sample, from the large groups to the species"
        :view="cardView"
        aria-labelledby="all-organisms"
    >
        <template #actions="{ compact }">
            <control-segments
                key="view"
                v-model="view"
                :items="VIEWS"
                :collapsed="compact"
                aria-label="Picture of all organisms"
            />
            <control-segments
                key="colors"
                v-model="colors"
                :items="COLORS"
                :collapsed="compact"
                aria-label="Colours"
            />
            <figure-download
                key="download"
                :figure="() => figure"
                :name="`all_organisms_${view}`"
            />
            <table-download
                key="table"
                :table="() => organismsTable(tree, study)"
                name="all_organisms"
            />
            <control-icon-button
                key="reset"
                icon="mdi-restore"
                label="Reset the view"
                @click="chart?.reset()"
            />
            <control-icon-button
                v-if="hasFullscreen"
                key="fullscreen"
                icon="mdi-fullscreen"
                label="Fullscreen"
                @click="fullscreen?.toggle()"
            />
        </template>

        <fullscreen-box
            ref="fullscreen"
            title="All organisms"
            :hint="hint"
        >
            <template #controls>
                <control-segments
                    v-model="view"
                    :items="VIEWS"
                    aria-label="Picture of all organisms"
                />
                <control-segments
                    v-model="colors"
                    :items="COLORS"
                    aria-label="Colours"
                />
                <control-icon-button
                    icon="mdi-restore"
                    label="Reset the view"
                    @click="chart?.reset()"
                />
            </template>
            <div
                ref="figure"
                class="all-organisms"
            >
                <card-legend :colors="legend" />
                <div
                    class="all-organisms__chart"
                    @keydown.enter.space.capture="keepOut"
                >
                    <icicle
                        v-if="view === 'icicle'"
                        ref="chart"
                        :ncbi-root="icicleTree"
                        :configure="configureIcicle"
                        @zoom="focus = $event"
                    />
                    <sunburst
                        v-else
                        ref="chart"
                        v-model="focus"
                        :ncbi-root="tree"
                        :configure="configureSunburst"
                        external-controls
                    />
                </div>
            </div>
        </fullscreen-box>

        <div
            v-if="chosen"
            class="all-organisms__chosen"
            role="status"
        >
            <p>
                <component
                    :is="chosen.extra.rank === 'species' ? 'em' : 'span'"
                    class="study-table__name"
                >
                    {{ chosen.name }}
                </component>
                <span class="all-organisms__rank">{{ chosen.extra.rank }}, part of the whole sample</span>
            </p>
            <share-change
                :averages="chosen.extra.averages"
                :change="chosen.extra.change"
            />
            <button
                v-if="toShow"
                type="button"
                class="ui-link"
                @click="emit('show', toShow.rank, chosen.name)"
            >
                {{ toShow.text }}
            </button>
        </div>
        <template #footer>
            {{ hint }}
            <template v-if="hasOthers">
                <br>The table below and the other pages leave out the animals and plants, such as the host and its food. So a
                microbe has a larger part there, and its change can be clear there and not here.
            </template>
        </template>
    </report-card>
</template>

<script setup lang="ts">
import { useFullscreen } from "@vueuse/core";
import * as d3 from "d3";
import { computed, ref, useTemplateRef, watch } from "vue";
import type { IcicleSettings, SunburstSettings } from "unipept-visualizations";
import CardLegend from "@/components/analysis/study/CardLegend.vue";
import FigureDownload from "@/components/analysis/study/FigureDownload.vue";
import ShareChange from "@/components/analysis/study/ShareChange.vue";
import { organismsTable } from "@/components/analysis/study/studyTables";
import TableDownload from "@/components/analysis/study/TableDownload.vue";
import { RANK_NAMES } from "@/components/analysis/study/who/ShownTaxon";
import Icicle from "@/components/results/taxonomic/Icicle.vue";
import Sunburst from "@/components/results/taxonomic/Sunburst.vue";
import FullscreenBox from "@/components/shared/FullscreenBox.vue";
import ReportCard from "@/components/shared/ReportCard.vue";
import ControlIconButton from "@/components/shared/controls/ControlIconButton.vue";
import ControlSegments from "@/components/shared/controls/ControlSegments.vue";
import useDataColors from "@/composables/useDataColors";
import type { ChartActions, FullscreenActions } from "@/composables/useReportCharts";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { shareText, timesText, verdictText } from "@/logic/processors/study/ChangeWords";
import { findNode, membersAt, ROOT, UNNAMED, withUnnamed } from "@/logic/processors/study/OrganismTree";
import type { OrganismNode } from "@/logic/processors/study/OrganismTree";
import { escapeHtml, formatNumber } from "@/logic/utils/Formatting";
import useStudyStore from "@/store/StudyStore";

/**
 * All microbes, animals and plants of both groups in one picture, from the domains to the species, in which the user can
 * zoom in.
 */
const props = defineProps<{
    tree: OrganismNode;
}>();

const emit = defineEmits<{
    /** The user wants to see the microbes of this taxon, or the taxon itself, in the table of the microbes. */
    show: [rank: "species" | "family", name: string];
}>();

const study = useStudyStore();

type View = "icicle" | "sunburst";
const VIEWS: { value: View, title: string }[] = [
    { value: "icicle", title: "Icicle" }, { value: "sunburst", title: "Sunburst" }
];
const view = ref<View>("icicle");
type Colors = "changes" | "branches";
const COLORS: { value: Colors, title: string }[] = [
    { value: "changes", title: "Changes" }, { value: "branches", title: "Branches" }
];
const colors = ref<Colors>(study.canTest ? "changes" : "branches");

const figure = useTemplateRef("figure");
const chart = useTemplateRef<ChartActions>("chart");
const { isSupported: hasFullscreen } = useFullscreen();
const fullscreen = useTemplateRef<FullscreenActions>("fullscreen");
/** In fullscreen it stays, so that the element that fills the screen is not replaced. */
const cardView = ref(view.value);
watch([view, () => fullscreen.value?.isFullscreen], ([view, isFullscreen]) => {
    if (!isFullscreen) {
        cardView.value = view;
    }
});

const hint = computed(() => view.value === "icicle"
    ? "Click a cell to zoom in. Click the first column or right-click to zoom out."
    : "Click a part to zoom in, and the middle to zoom out.");

/** The taxon that fills the picture. */
const focus = ref<NcbiId | undefined>(ROOT);
watch([view, () => props.tree], () => focus.value = ROOT);
const chosen = computed(() =>
    focus.value === undefined || focus.value === ROOT ? undefined : findNode(props.tree, focus.value));

const animalsAndPlants = computed(() => study.study?.animalsAndPlants);
const hasOthers = computed(() => {
    const { species = [], families = [] } = study.parts?.animalsAndPlants ?? {};
    return species.length + families.length > 0;
});
/** The species and families of the table, which has only microbes. */
const isInTable = ({ id }: OrganismNode) => !animalsAndPlants.value?.has(id);
const toShow = computed(() => {
    if (!chosen.value) {
        return undefined;
    }
    const { rank } = chosen.value.extra;
    for (const below of ["species", "family"] as const) {
        const members = membersAt(chosen.value, below);
        const count = members.filter(isInTable).length;
        if (count > 0) {
            const { one, many } = RANK_NAMES[below];
            const kind = count < members.length ? " of microbes" : "";
            return { rank: below, text: `Show its ${formatNumber(count)} ${count === 1 ? one : many}${kind} in the table` };
        }
    }
    return (rank === "species" || rank === "family") && isInTable(chosen.value)
        ? { rank, text: "Show it in the table" }
        : undefined;
});

const styles = getComputedStyle(document.documentElement);
const changeColors = {
    more: styles.getPropertyValue("--ui-more").trim(),
    less: styles.getPropertyValue("--ui-less").trim(),
    none: styles.getPropertyValue("--ui-taxon-other").trim()
};
const branchColors = useDataColors();
const legend = computed(() => [
    ...colors.value === "changes"
        ? [
            { name: "clearly more", color: changeColors.more }, { name: "clearly less", color: changeColors.less },
            { name: "not clear", color: changeColors.none }
        ]
        : [],
    { name: "no known name at that rank" }
]);

const changeOf = ({ extra }: { extra?: Partial<OrganismNode["extra"]> }): keyof typeof changeColors => {
    if (!extra?.change?.isClear) {
        return "none";
    }
    return extra.change.change > 0 ? "more" : "less";
};
const sharesOf = ({ averages }: OrganismNode["extra"]) => averages.map(shareText).join(" → ");
/** The text of a tooltip, which is HTML. */
const tooltipText = ({ extra }: { extra?: OrganismNode["extra"] }) => {
    const groups: [string, string] = [escapeHtml(study.firstGroup!.name), escapeHtml(study.secondGroup!.name)];
    const verdict = extra!.rank === "root" ? "" : `, ${verdictText(extra!.change, extra!.averages)}`;
    return `${extra!.rank === "root" ? "" : `${extra!.rank}, `}${sharesOf(extra!)} of the whole sample<br/>`
        + timesText(...extra!.averages, groups) + verdict;
};

/** The colours of every node, by its id: its change, or its branch, lighter for a lower rank. */
const colorOfNode = computed(() => {
    const colorOf = new Map<NcbiId, string>();
    const add = (node: OrganismNode, branch: string, depth: number) => {
        colorOf.set(node.id, colors.value === "changes"
            ? changeColors[changeOf(node)]
            : d3.interpolateRgb(branch, "#ffffff")(Math.min(0.6, 0.12 * depth)));
        node.children.forEach(child => add(child, branch, depth + 1));
    };
    [props.tree, ...props.tree.children].forEach(node =>
        colorOf.set(node.id, changeColors[colors.value === "changes" ? changeOf(node) : "none"]));
    // Below the domains, which are too few for branches
    const branches = props.tree.children.flatMap(node => node.extra.rank === "domain" ? node.children : [node]);
    d3.sort(branches, ({ count }) => -count)
        .forEach((node, i) => add(node, branchColors[i % branchColors.length], 0));
    return colorOf;
});
/** In an icicle, the children fill their parent. A sunburst leaves room for what has no known name by itself. */
const icicleTree = computed(() => withUnnamed(props.tree));
/** The keyboard cannot zoom in to what has no known name either: there is nothing in it. */
const keepOut = (event: KeyboardEvent) => {
    if ((event.target as Element).getAttribute("aria-label")?.startsWith(UNNAMED)) {
        event.preventDefault();
        event.stopPropagation();
    }
};
const configureIcicle = computed(() => {
    const colorOf = colorOfNode.value;
    return (settings: IcicleSettings) => {
        const textOfGroup = settings.getTooltipText;
        settings.minNodeSize = 20;
        settings.formatCount = shareText;
        settings.getSecondaryLabel = ({ name, count, extra }, { kind }) =>
            kind === "node" && name !== UNNAMED ? sharesOf(extra) : shareText(count);
        settings.getTooltipText = (node, info) => info.kind === "node" && !info.expandedGroup
            ? tooltipText(node)
            : textOfGroup.call(settings, node, { ...info, grouped: info.grouped.filter(({ name }) => name !== UNNAMED) });
        // Without a colour, the mouse cannot click on a cell, and there is no tooltip
        settings.getColor = ({ id, name }) => name === UNNAMED ? "none" : colorOf.get(id) ?? changeColors.none;
    };
});

const configureSunburst = computed(() => {
    const places = new Map([...colorOfNode.value.keys()].map((id, place) => [id, place]));
    const palette = [...colorOfNode.value.values()];
    return (settings: SunburstSettings) => {
        settings.width = settings.height = 2 * settings.radius;
        settings.useFixedColors = true;
        settings.fixedColorPalette = palette;
        settings.fixedColorHash = ({ id }) => places.get(id) ?? 0;
        settings.getTooltipText = tooltipText;
        settings.getTitleText = ({ name, extra }) => `${name}: ${sharesOf(extra)}`;
    };
});
</script>

<style scoped>
.all-organisms {
    display: flex;
    flex-direction: column;
}

.all-organisms__chart {
    height: 540px;
    padding: 4px 8px 8px;
}

:global(.fullscreen-box--on .all-organisms__chart) {
    flex: 1;
    min-height: 0;
}

/* The parts of a sunburst are apart, and those of deeper levels wait until the user zooms in. */
.all-organisms__chart :deep(.arc) {
    stroke: var(--ui-surface);
    stroke-width: 1;
}

.all-organisms__chart :deep(.arc.toHide) {
    opacity: 0;
}

.all-organisms__chosen {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 28px;
    padding: 10px 16px;
    border-top: 1px solid var(--ui-border);
    background: var(--ui-surface-hover);
    font-size: 14px;
}

.all-organisms__chosen p {
    margin: 0 !important;
}

.all-organisms__chosen .study-table__name {
    font-size: 15px;
    font-weight: 500;
    color: var(--ui-text-strong);
}

.all-organisms__rank {
    display: block;
    font-size: 13px;
    color: var(--ui-text-muted);
}

.all-organisms__chosen .ui-link {
    margin-left: auto;
}
</style>
