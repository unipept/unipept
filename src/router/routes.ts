import type { RouteRecordRaw } from "vue-router";
import docsPages from "virtual:docs-pages";
import { buildDocsSections, docsSectionConfigs, type DocsSectionConfig } from "@/logic/docs/DocsSections";
import { docsRoutes } from "./DocsRoutes";

const docsSections = buildDocsSections(
    docsSectionConfigs(import.meta.glob<DocsSectionConfig>("/src/content/docs/*/_section.ts", { eager: true, import: "default" })),
    docsPages
);

const spaMeta = {
    publication: "Vande Moortele et al. (2025) Journal of Proteome Research",
    publicationLink: "doi.org/10.1021/acs.jproteome.4c00848",
    docsFrame: true
};

const mpaMeta = {
    publication: "Vande Moortele et al. (2025) Journal of Proteome Research",
    publicationLink: "doi.org/10.1021/acs.jproteome.4c00848",
};

const newsMeta = {
    publication: "Gurdeep Singh et al. (2019) Journal of Proteome Research",
    publicationLink: "doi:10.1021/acs.jproteome.8b00716"
};

export const routes: RouteRecordRaw[] = [
    {
        path: "/",
        component: () => import("@/components/pages/HomePage.vue"),
        meta: {
            publication: "Vande Moortele et al. (2024) BioRXiv",
            publicationLink: "doi.org/10.1101/2024.09.26.615136"
        }
    },
    {
        path: "/privacy",
        component: () => import("@/components/pages/PrivacyPolicyPage.vue"),
        meta: {}
    },
    {
        // One page for the start page and the results, which keeps the search bar when the peptide changes
        path: "/spa",
        alias: "/tpa",
        component: () => import("@/components/pages/features/SinglePeptideAnalysisPage.vue"),
        meta: spaMeta,
        children: [
            {
                path: "",
                component: () => import("@/components/analysis/single/SinglePeptideHome.vue"),
                meta: spaMeta
            },
            {
                path: ":sequence",
                name: "spaResult",
                component: () => import("@/components/pages/features/SinglePeptideAnalysisResultPage.vue"),
                meta: spaMeta
            }
        ]
    },
    {
        path: "/mpa",
        component: () => import("@/components/pages/features/analysis/MetaproteomeHomePage.vue"),
        meta: mpaMeta
    },
    {
        path: "/mpa/result",
        name: "mpaResult",
        component:  () => import("@/components/pages/features/analysis/MetaproteomeResultsPage.vue"),
        children: [
            { path: "home", name: "home", component: () => import("@/components/pages/features/analysis/MetaproteomeHomePage.vue"), meta: mpaMeta },
            { path: "single", name: "mpaSingle", component: () => import("@/components/pages/features/analysis/MetaproteomeSinglePage.vue"), meta: mpaMeta },
            { path: "compare", name: "mpaCompare", component: () => import("@/components/pages/features/analysis/MetaproteomeComparativePage.vue"), meta: mpaMeta },
            {
                path: "study",
                name: "mpaStudy",
                component: () => import("@/components/pages/features/analysis/ChooseComparisonPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/overview",
                name: "mpaStudyOverview",
                component: () => import("@/components/pages/features/analysis/OverviewPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/changed",
                name: "mpaStudyChanged",
                component: () => import("@/components/pages/features/analysis/WhatChangedPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/why",
                name: "mpaStudyWhy",
                component: () => import("@/components/pages/features/analysis/WhyChangedPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/makers",
                name: "mpaStudyMakers",
                component: () => import("@/components/pages/features/analysis/WhoDoesWhatPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/steps",
                name: "mpaStudySteps",
                component: () => import("@/components/pages/features/analysis/WhichStepsPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/who",
                name: "mpaStudyWho",
                component: () => import("@/components/pages/features/analysis/WhoIsTherePage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/alike",
                name: "mpaStudyAlike",
                component: () => import("@/components/pages/features/analysis/HowAlikePage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            {
                path: "study/question",
                name: "mpaStudyQuestion",
                component: () => import("@/components/pages/features/analysis/OwnQuestionPage.vue"),
                meta: { ...mpaMeta, docsFrame: true }
            },
            { path: "export", name: "mpaExport", component: () => import("@/components/pages/features/analysis/MetaproteomeExportPage.vue"), meta: mpaMeta },
            { path: "database", name: "mpaDatabase", component: () => import("@/components/pages/features/analysis/MetaproteomeDatabasePage.vue"), meta: mpaMeta },
        ],
        meta: mpaMeta
    },
    {
        path: "/about",
        component:  () => import("@/components/pages/AboutPage.vue"),
        meta: {
            publication: "Gurdeep Singh et al. (2019) Journal of Proteome Research",
            publicationLink: "doi:10.1021/acs.jproteome.8b00716"
        }
    },
    {
        path: "/news",
        component: () => import("@/components/pages/NewsPage.vue"),
        children: [
            { path: "", component: () => import("@/components/pages/news/NewsOverviewPage.vue"), meta: newsMeta },
            { path: "api", component: () => import("@/components/pages/news/APINewsPage.vue"), meta: newsMeta },
            { path: "cli", component: () => import("@/components/pages/news/CLINewsPage.vue"), meta: newsMeta },
            { path: "web", component: () => import("@/components/pages/news/WebNewsPage.vue"), meta: newsMeta },
            { path: "desktop", component: () => import("@/components/pages/news/DesktopNewsPage.vue"), meta: newsMeta },
        ],
        meta: newsMeta
    },
    {
        path: "/publications",
        component: () => import("@/components/pages/PublicationsPage.vue"),
        meta: {
            publication: "Gurdeep Singh et al. (2019) Journal of Proteome Research",
            publicationLink: "doi:10.1021/acs.jproteome.8b00716"
        }
    },
    {
        path: "/docs",
        component: () => import("@/components/docs/DocsHub.vue"),
        props: { sections: docsSections },
        meta: { title: "Documentation · Unipept" }
    },
    ...docsRoutes(docsSections, () => import("@/components/docs/DocsLayout.vue"))
]
