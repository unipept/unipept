// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import mountComponent from "../../../tests/unit/mountComponent";
import { routerAt } from "../../../tests/unit/renderComponent";
import DocsHub from "./DocsHub.vue";

const page = (path: string, label: string) => ({ page: { path }, label });
const sections = [
    { name: "desktop", title: "Desktop", path: "/desktop", deprecated: true, caseStudies: [], publication: "Desktop paper" },
    {
        name: "clidocs", title: "Command line", path: "/clidocs", description: "Unipept in a terminal.", start: page("/clidocs/install", "Installation"),
        caseStudies: [page("/clidocs/casestudies/tpa", "A tumour sample")], publication: "CLI paper", publicationLink: "10.1000/cli"
    },
    { name: "apidocs", title: "API", path: "/apidocs", caseStudies: [] }
];

const mountHub = async () => (await mountComponent(DocsHub, { sections }, {}, [await routerAt("/docs")])).page;

describe("DocsHub", () => {
    it("has a card per section in order, with its links", async () => {
        const hub = await mountHub();

        expect(hub.findAll(".docs-hub__card").map(card => card.findAll("a").map(link => [link.text(), link.attributes("href")]))).toEqual([
            [["API", "/apidocs"]],
            [["Command line", "/clidocs"], ["Installation", "/clidocs/install"], ["A tumour sample", "/clidocs/casestudies/tpa"]],
            [["Desktop", "/desktop"]]
        ]);
        expect(hub.findAll(".docs-hub__badge").map(badge => badge.text())).toEqual(["Deprecated"]);
    });

    it("says how to cite the sections with a paper", async () => {
        const hub = await mountHub();

        expect(hub.findAll(".docs-hub__citations dt").map(term => term.text())).toEqual(["Command line", "Desktop"]);
        expect(hub.findAll(".docs-hub__citations a").map(link => link.text())).toEqual(["CLI paper"]);
        expect(hub.get(".docs-hub__citations a").attributes("href")).toContain("10.1000/cli");
    });
});
