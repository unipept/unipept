<template>
    <project-view
        v-model:manage-samples="manageSamplesDialogOpen"
        v-model:selected-analyses="comparativeAnalysisState.selectedAnalyses"
        v-model:selected-group="comparativeAnalysisState.selectedGroup"
        :project="project"
        :multi-select="true"
    >
        <template v-if="!project.empty">
            <template v-if="!comparativeAnalysisState.selectedAnalyses || comparativeAnalysisState.selectedAnalyses.length < 2">
                <no-selected-samples-placeholder />
            </template>
            <template v-else-if="areAllFinished">
                <comparative-summary
                    v-model:selected-analyses="comparativeAnalysisState.selectedAnalyses"
                    :groups="project.groups"
                />

                <v-unipept-card class="mt-4 pa-0" style="padding: 0; overflow: hidden;">
                    <v-tabs
                        v-model="selectedComparativeTab"
                        bg-color="primary"
                        slider-color="secondary"
                    >
                        <v-tab text="Barplot" />
                        <v-tab text="Heatmap" />
                    </v-tabs>
                    <v-card-text class="pa-0">
                        <v-tabs-window v-model="selectedComparativeTab">
                            <v-tabs-window-item>
                                <taxonomic-barplot :analyses="comparativeAnalysisState.selectedAnalyses" comparative />
                            </v-tabs-window-item>
                            <v-tabs-window-item>
                                <comparative-heatmap :analyses="comparativeAnalysisState.selectedAnalyses" />
                            </v-tabs-window-item>
                        </v-tabs-window>
                    </v-card-text>
                </v-unipept-card>

                <v-unipept-card class="mt-4 pa-0">
                    <v-tabs
                        v-model="selectedFunctionalComparativeTab"
                        bg-color="primary"
                        slider-color="secondary"
                    >
                        <v-tab>
                            <v-tooltip>
                                <template #activator="{ props: tooltip }">
                                    <span v-bind="tooltip">
                                        PathwayPilot
                                        <v-icon
                                            v-bind="tooltip"
                                            color="yellow"
                                        >
                                            mdi-creation-outline
                                        </v-icon>
                                    </span>
                                </template>
                                <span>New since Unipept 6.5.0!</span>
                            </v-tooltip>
                        </v-tab>
                    </v-tabs>
                    <v-card-text class="pa-0">
                        <v-tabs-window v-model="selectedFunctionalComparativeTab">
                            <v-tabs-window-item>
                                <comparative-pathway-pilot :analyses="comparativeAnalysisState.selectedAnalyses" :groups="project.groups" />
                            </v-tabs-window-item>
                        </v-tabs-window>
                    </v-card-text>
                </v-unipept-card>
            </template>
            <div
                v-else-if="isAnalysing"
                class="d-flex align-center justify-center h-100"
            >
                <analysis-summary-progress />
            </div>
            <template v-else-if="hasSomeFailed">
                <ui-callout
                    type="danger"
                    role="alert"
                    class="my-2"
                >
                    <p>
                        An error occurred during the analysis of one or more samples. Check the single analysis page for
                        more information about what might have caused this error.
                    </p>
                    <template #actions>
                        <v-btn variant="outlined" prepend-icon="mdi-refresh" @click="reanalyseFailedSamples()">
                            Reanalyse failed samples
                        </v-btn>
                    </template>
                </ui-callout>
            </template>
        </template>
    </project-view>
</template>

<script setup lang="ts">
import ProjectView from "@/components/project/ProjectView.vue";
import {computed, ref, Ref} from "vue";
import ComparativeSummary from "@/components/analysis/comparative/ComparativeSummary.vue";
import TaxonomicBarplot from "@/components/results/taxonomic/TaxonomicBarplot.vue";
import useAppStateStore from "@/store/AppStateStore";
import useUnipeptAnalysisStore from "@/store/UnipeptAnalysisStore";
import NoSelectedSamplesPlaceholder from "@/components/analysis/comparative/NoSelectedSamplesPlaceholder.vue";
import {AnalysisStatus} from "@/store/AnalysisStatus";
import AnalysisSummaryProgress from "@/components/analysis/multi/AnalysisSummaryProgress.vue";
import ComparativeHeatmap from "@/components/analysis/comparative/heatmap/ComparativeHeatmap.vue";
import ComparativePathwayPilot from "@/components/analysis/comparative/pathway/ComparativePathwayPilot.vue";
import {GroupAnalysisStore} from "@/store/GroupAnalysisStore";
import UiCallout from "@/components/shared/UiCallout.vue";

const manageSamplesDialogOpen: Ref<[boolean, GroupAnalysisStore | undefined]> = ref([false, undefined]);
const selectedComparativeTab = ref(0);
const selectedFunctionalComparativeTab = ref(0);

const { project } = useUnipeptAnalysisStore();

const {
    comparativeAnalysisState,
} = useAppStateStore();

// Are all samples finished with their analysis?
const areAllFinished = computed(() => comparativeAnalysisState.selectedAnalyses.every(s => s.status === AnalysisStatus.Finished));

// Are one or more samples still being analysed?
const isAnalysing = computed(() => comparativeAnalysisState.selectedAnalyses.some(s => s.status === AnalysisStatus.Pending || s.status === AnalysisStatus.Running));

// Did one or more of the selected samples fail?
const hasSomeFailed = computed(() => comparativeAnalysisState.selectedAnalyses.some(s => s.status === AnalysisStatus.Failed));

const reanalyseFailedSamples = () => {
    for (const sample of comparativeAnalysisState.selectedAnalyses) {
        if (sample.status === AnalysisStatus.Failed) {
            sample.analyse();
        }
    }
}
</script>

<style scoped>

</style>
