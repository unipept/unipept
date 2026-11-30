import { defineDocsSection } from "@/logic/docs/DocsSections";

export default defineDocsSection({
    title: "Desktop",
    icon: "mdi-desktop-tower-monitor",
    publication: "Verschaffelt et al. (2023) Journal of Proteome Research",
    publicationLink: "doi.org/10.1021/acs.jproteome.3c00091",
    deprecated: true,
    description: "Analyse metaproteomics projects on your own computer.",
    menu: ["", "application-overview", "project-management", "single-assay-analysis", "comparative-analysis", "configuration", "faq"]
});
