<template>
    <v-navigation-drawer
        class="project-drawer"
        :rail="isSmall"
        :width="272"
        permanent
        aria-label="Pages of the project"
    >
        <v-list nav>
            <project-drawer-item
                title="Homepage"
                icon="mdi-home"
                :to="{ name: 'home' }"
                :small="isSmall"
            />

            <v-divider class="my-1" />

            <project-drawer-item
                title="Single analysis"
                icon="mdi-test-tube"
                :to="{ name: 'mpaSingle' }"
                :small="isSmall"
            />
            <project-drawer-item
                title="Comparative analysis"
                icon="unipept:test-tube-multiple"
                :to="{ name: 'mpaCompare' }"
                :small="isSmall"
            />
            <template v-if="isStudyPage">
                <v-divider class="my-1" />
                <v-list-subheader v-if="!isSmall">Compare groups</v-list-subheader>
            </template>
            <project-drawer-item
                v-for="page of studyItems"
                :key="page.to.name"
                v-bind="page"
                :small="isSmall"
            />
        </v-list>

        <template #append>
            <v-list nav>
                <project-drawer-item
                    title="Export project"
                    icon="mdi-file-download"
                    :to="{ name: 'mpaExport' }"
                    :small="isSmall"
                />
                <project-drawer-item
                    title="Manage databases"
                    icon="mdi-database-cog"
                    :to="{ name: 'mpaDatabase' }"
                    :small="isSmall"
                />
                <project-drawer-item
                    v-if="hasRoom && isStudyPage"
                    :title="isSmall ? 'Make this bar wide' : 'Make this bar small'"
                    :icon="isSmall ? 'mdi-chevron-double-right' : 'mdi-chevron-double-left'"
                    :small="isSmall"
                    @click="wantsSmall = !wantsSmall"
                />
            </v-list>
        </template>
    </v-navigation-drawer>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { useDisplay } from "vuetify";
import ProjectDrawerItem from "@/components/project/ProjectDrawerItem.vue";

/**
 * The bar on the left of an open project. On the pages that compare groups it also lists these pages, and it is wide
 * enough for their names, unless the user makes it small or the screen is narrow.
 */

/**
 * The pages that compare two groups: first the microbes, then what they do, how alike the samples are, and at last one
 * question of the user.
 */
const STUDY_PAGES = [
    { title: "Choose what to compare", icon: "mdi-swap-horizontal", to: { name: "mpaStudy" } },
    { title: "Overview", icon: "mdi-view-dashboard-outline", to: { name: "mpaStudyOverview" } },
    { title: "Who is there?", icon: "mdi-bacteria-outline", to: { name: "mpaStudyWho" } },
    { title: "What changed?", icon: "mdi-swap-vertical", to: { name: "mpaStudyChanged" } },
    { title: "Why did it change?", icon: "mdi-help-circle-outline", to: { name: "mpaStudyWhy" } },
    { title: "Who does what?", icon: "mdi-dots-grid", to: { name: "mpaStudyMakers" } },
    { title: "Which steps change?", icon: "mdi-transit-connection-variant", to: { name: "mpaStudySteps" } },
    { title: "How alike are the samples?", icon: "mdi-chart-scatter-plot", to: { name: "mpaStudyAlike" } },
    { title: "Your own question", icon: "mdi-message-question-outline", to: { name: "mpaStudyQuestion" } }
];

const route = useRoute();
const { lgAndUp: hasRoom } = useDisplay();

const wantsSmall = ref(false);

const isStudyPage = computed(() => STUDY_PAGES.some(({ to }) => to.name === route.name));
/** On the other pages, one link leads to all of these pages. */
const studyItems = computed(() => isStudyPage.value
    ? STUDY_PAGES
    : [{ ...STUDY_PAGES[0], title: "Compare groups", icon: "mdi-compare-horizontal" }]);
const isSmall = computed(() => !isStudyPage.value || !hasRoom.value || wantsSmall.value);
</script>

<style scoped>
.project-drawer {
    color: var(--ui-text);
}
</style>
