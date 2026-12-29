import { describe, expect, it } from "vitest";
import { h } from "vue";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import type { DocsPageData, MarkdownHeader } from "virtual:docs-pages";
import { buildDocsSections } from "@/logic/docs/DocsSections";
import { docsRoutes } from "@/router/DocsRoutes";
import renderComponent from "../../../tests/unit/renderComponent";
import DocsLayout from "./DocsLayout.vue";

const header = (level: number, title: string, slug: string, children: MarkdownHeader[] = []): MarkdownHeader =>
    ({ level, title, slug, link: `#${slug}`, children });

const page = (file: string, title: string, frontmatter: Record<string, unknown> = {}, headers: MarkdownHeader[] = []): DocsPageData => ({
    file,
    title,
    frontmatter,
    headers,
    load: async () => ({ default: { render: () => h("div", { class: "vp-doc" }, `Content of ${file}`) } as never })
});

const sections = buildDocsSections(
    {
        cli: {
            title: "CLI",
            publication: "Verschaffelt et al. (2020) Bioinformatics",
            publicationLink: "doi.org/10.1093/bioinformatics/btaa553",
            menu: ["", { title: "Commands", pages: ["pept2lca", "pept2prot"] }]
        },
        apidocs: {
            title: "API",
            publication: "Mesuere et al. (2016) Bioinformatics",
            publicationLink: "doi:10.1093/bioinformatics/btw039",
            menu: ["pept2lca"]
        }
    },
    [
        page("apidocs/pept2lca.md", "pept2lca", { layout: "api" }),
        page("cli/index.md", "Unipept CLI"),
        page(
            "cli/pept2lca.md",
            "unipept pept2lca",
            { subtitle: "Returns the lowest common ancestor.", menuLabel: "pept2lca" },
            [header(2, "Input", "input", [header(3, "Fasta", "fasta")]), header(2, "Output", "output")]
        ),
        page("cli/pept2prot.md", "unipept pept2prot")
    ]
);

async function render(path: string): Promise<string> {
    const router = createRouter({ history: createMemoryHistory(), routes: docsRoutes(sections, DocsLayout) });
    await router.push(path);
    await router.isReady();
    return renderComponent(RouterView, {}, {}, [router]);
}

/** The opening tags of the links to `href`, so attributes can be checked in any order. */
const links = (html: string, href: string) => html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`, "g")) ?? [];

describe("DocsLayout", () => {
    it("shows the title, subtitle and content of the page", async () => {
        const html = await render("/cli/pept2lca");

        expect(html).not.toContain("<main");
        expect(html).toMatch(/<h1 class="docs-page-header__title"[^>]*>unipept pept2lca<\/h1>/);
        expect(html).toContain("Returns the lowest common ancestor.");
        expect(html).toContain("Content of cli/pept2lca.md");
        expect(html).toContain(`href="https://github.com/unipept/unipept/edit/main/src/content/docs/cli/pept2lca.md"`);
    });

    it("shows the section menu with the current page marked", async () => {
        const html = await render("/cli/pept2lca");

        expect(html).toMatch(/<nav aria-label="CLI" class="docs-side-menu"/);
        expect(html).toMatch(/<div class="docs-side-menu__group ui-label"[^>]*>Commands<\/div>/);
        const [current] = links(html, "/cli/pept2lca");
        expect(current).toContain("docs-side-menu__link--active");
        expect(current).toContain(`aria-current="page"`);
        expect(links(html, "/cli/pept2prot")[0]).not.toContain("docs-side-menu__link--active");
    });

    it("names the section above the menu", async () => {
        expect(await render("/cli/pept2lca")).toMatch(/<span class="docs-section-switcher__title"[^>]*>CLI<\/span>/);
        expect(await render("/apidocs/pept2lca")).toMatch(/<span class="docs-section-switcher__title"[^>]*>API<\/span>/);
    });

    it("lists the headings under On this page", async () => {
        const html = await render("/cli/pept2lca");

        expect(html).toContain("On this page");
        expect(links(html, "/cli/pept2lca#input")[0]).toContain("page-toc__link--level-2");
        expect(links(html, "/cli/pept2lca#fasta")[0]).toContain("page-toc__link--level-3");
        expect(links(html, "/cli/pept2lca#output")[0]).toContain("page-toc__link--level-2");
    });

    it("links to the previous and next page in the menu", async () => {
        const html = await render("/cli/pept2lca");

        expect(links(html, "/cli").find(link => link.includes(`rel="prev"`))).toBeDefined();
        expect(html).toMatch(/Previous<\/span> Unipept CLI/);
        expect(links(html, "/cli/pept2prot").find(link => link.includes(`rel="next"`))).toBeDefined();
        expect(html).toMatch(/Next<\/span> unipept pept2prot/);
    });

    it("shows the breadcrumb, and no publication next to On this page", async () => {
        const html = await render("/cli/pept2lca");

        expect(html).toMatch(/<nav aria-label="Breadcrumb"[^>]*>.*CLI.*Commands.*pept2lca/s);
        expect(links(html, "/cli").length).toBeGreaterThan(0);
        expect(html).not.toContain("Verschaffelt et al. (2020) Bioinformatics");
    });

    it("leaves out On this page for a page without headings", async () => {
        const html = await render("/cli");

        expect(html).not.toContain("On this page");
        expect(html).not.toContain("ui-layout__bar-toc");
        expect(html).not.toContain(`rel="prev"`);
    });

    it("has a bar with buttons for the menu and On this page, which CSS shows on a narrow screen", async () => {
        const html = await render("/cli/pept2lca");

        expect(html).toMatch(/<button type="button" class="ui-layout__bar-button docs-layout__bar-menu"[^>]*aria-controls="docs-menu" aria-expanded="false"/);
        expect(html).toMatch(/<aside id="docs-menu"/);
        expect(html).toMatch(/class="[^"]*ui-layout__bar-toc"[^>]*>\s*On this page/);
    });

    it("has a Request button instead of On this page on an API page", async () => {
        const html = await render("/apidocs/pept2lca");

        expect(html).toMatch(/<div class="ui-frame docs-layout docs-layout--api"/);
        expect(html).toMatch(/aria-controls="api-panel" aria-expanded="false"[^>]*>\s*Request/);
        expect(html).not.toContain("ui-layout__toc");
    });

    it("says how to cite the section at the bottom of an API page", async () => {
        const html = await render("/apidocs/pept2lca");

        expect(links(html, "https://doi.org/10.1093/bioinformatics/btw039")).toHaveLength(1);
        expect(html).toMatch(/Cite:.*>Mesuere et al\. \(2016\) Bioinformatics<\/a>/s);
    });
});
