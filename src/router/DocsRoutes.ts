import type { RouteComponent, RouteRecordRaw } from "vue-router";
import { docsDocumentTitle, type DocsPage, type DocsSection } from "@/logic/docs/DocsSections";

declare module "vue-router" {
    interface RouteMeta {
        publication?: string;
        publicationLink?: string;
        /** Title of the browser tab; the default is "Unipept". */
        title?: string;
        /** Set on the routes of Markdown docs pages. */
        docs?: { section: DocsSection; page: DocsPage };
        /**
         * The page sets its own width and padding with the frame of the docs pages (.docs-frame in
         * docs-controls.css).
         */
        docsFrame?: boolean;
    }
}

/**
 * One route per section, shown in `layout` with all sections as its `sections` prop, with a child route per page.
 * A page's URL is its path in the section, and each page is loaded when it is first opened.
 */
export function docsRoutes(sections: DocsSection[], layout: RouteComponent | (() => Promise<RouteComponent>)): RouteRecordRaw[] {
    return sections.map(section => {
        const publication = { publication: section.publication, publicationLink: section.publicationLink };
        return {
            path: section.path,
            component: layout,
            props: { sections },
            meta: publication,
            children: section.pages.map(page => ({
                path: page.path.slice(section.path.length + 1),
                component: page.load,
                meta: { ...publication, title: docsDocumentTitle(section, page), docs: { section, page }, docsFrame: true }
            }))
        };
    });
}
