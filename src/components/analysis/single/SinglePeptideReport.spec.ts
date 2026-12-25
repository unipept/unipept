// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { reactive } from "vue";
import mountComponent from "../../../../tests/unit/mountComponent";
import { routerAt } from "../../../../tests/unit/renderComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../tests/unit/reportFakes";
import { AnalysisStatus } from "@/store/AnalysisStatus";
import SinglePeptideReport from "./SinglePeptideReport.vue";

const store = vi.hoisted(() => ({ create: vi.fn() }));
const page = vi.hoisted(() => ({ headers: undefined as any, loading: undefined as any }));

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/store/PeptideAnalysisStore", () => ({ default: store.create }));
vi.mock("@/composables/useSinglePeptidePage", () => ({
    useSinglePeptideHeaders: (headers: unknown) => page.headers = headers,
    useSinglePeptideLoading: (loading: unknown) => page.loading = loading
}));
vi.mock("@/composables/communication/quick-go/useQuickGo", () => ({ default: () => ({ process: () => new Promise(() => {}) }) }));
vi.mock("@/components/results/taxonomic/Icicle.vue", async () => ({ default: (await import("../../../../tests/unit/reportFakes")).chartStub("icicle") }));
vi.mock("@/components/results/taxonomic/Treeview.vue", async () => ({ default: (await import("../../../../tests/unit/reportFakes")).chartStub("tree") }));

const analyse = vi.fn();

const mountReport = async (assay: Record<string, unknown>, props: Record<string, unknown> = {}, path = "/spa/MDGTEYIIVK") => {
    const pinia = ontologyWith();
    const state = reactive({ ...fakePeptideAssay(), analysisError: "", analyse, ...assay });
    store.create.mockReturnValue(state);
    const mounted = await mountComponent(
        SinglePeptideReport, { peptide: "MDGTEYIIVK", equateIl: true, tryptic: false, ...props }, {}, [pinia, await routerAt(path)]
    );
    return { ...mounted, state };
};

const actions = (wrapper: Awaited<ReturnType<typeof mountReport>>["wrapper"]) =>
    wrapper.findAll(".docs-callout__actions a").map(link => [link.text(), link.attributes("href")]);

describe("SinglePeptideReport", () => {
    beforeEach(() => {
        analyse.mockReset();
        store.create.mockReset();
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("analyses the peptide with its settings once, and tells the page that it is busy", async () => {
        const { wrapper, state } = await mountReport({ status: AnalysisStatus.Running }, { equateIl: false, tryptic: true });

        expect(store.create.mock.calls[0].slice(1)).toEqual(["MDGTEYIIVK", expect.objectContaining({ equate: false, tryptic: true })]);
        expect(analyse).toHaveBeenCalledOnce();
        expect(wrapper.attributes("aria-busy")).toBe("true");
        expect(page.loading.value).toBe(true);
        expect(page.headers.value).toEqual([]);

        state.status = AnalysisStatus.Finished;
        await flushPromises();
        expect(page.loading.value).toBe(false);
        expect(wrapper.attributes("aria-busy")).toBe("false");
    });

    it("shows a card per part of the result, which On this page lists too", async () => {
        const { wrapper } = await mountReport({ proteins: [fakeProtein("P1", 2)] });

        const cards = wrapper.findAll("h2, h3").map(heading => [heading.attributes("id"), heading.text()]);
        expect(cards).toEqual([
            ["taxonomy", "Taxonomy"], ["function", "Function"], ["go-terms", "GO terms"], ["ec-numbers", "EC numbers"], ["interpro", "InterPro"],
            ["proteins", "Matched proteins"]
        ]);
        const listed = page.headers.value.flatMap((header: any) => [header, ...header.children]);
        expect(listed.map((header: any) => [header.slug, header.title])).toEqual(cards);
    });

    it("goes to the card in the address once the result is there", async () => {
        vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
            seen.push(this.id);
        });
        const seen: string[] = [];
        const { state } = await mountReport({ status: AnalysisStatus.Running, proteins: [fakeProtein("P1", 2)] }, {}, "/spa/MDGTEYIIVK#ec-numbers");
        expect(seen).toEqual([]);

        state.status = AnalysisStatus.Finished;
        await flushPromises();

        expect(seen).toEqual(["ec-numbers"]);
    });

    it.each([
        ["the analysis", true, "The analysis failed"],
        ["the connection of the visitor", false, "No connection to the Unipept service"]
    ])("names the cause of a failure: %s", async (_, online, title) => {
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);

        const { wrapper } = await mountReport({ status: AnalysisStatus.Failed, analysisError: "Error: unexpected answer" });

        expect(wrapper.get("[role=alert] .custom-block-title").text()).toBe(title);
    });

    it("shows the details of a failure, and tries again with the focus on the report", async () => {
        const { wrapper } = await mountReport({ status: AnalysisStatus.Failed, analysisError: "Error: 500" });

        expect(wrapper.get("details").text()).toContain("Error: 500");
        expect(page.loading.value).toBe(false);

        await wrapper.get("[role=alert] button").trigger("click");
        expect(analyse).toHaveBeenCalledTimes(2);
        expect(document.activeElement).toBe(wrapper.element);
        // An element without it does not get the focus in a browser, but it does in this test environment
        expect(wrapper.attributes("tabindex")).toBe("-1");
    });

    it.each([
        ["the tryptic restriction", true, true],
        ["a modification only", false, false]
    ])("names as the reason for no match %s", async (_, tryptic, named) => {
        const { wrapper } = await mountReport({}, { tryptic });

        expect(wrapper.get("p").text()).toContain("Unipept looks for the exact sequence");
        expect(wrapper.get("p").text().includes("only where trypsin can cut")).toBe(named);
    });

    it.each([
        ["no other search with I and L equated and all matches", { equateIl: true, tryptic: false }, []],
        ["a search with I and L equated", { equateIl: false, tryptic: false }, [["Search with I and L equated", "/spa/MDGTEYIIVK?equate=true"]]],
        ["a search without the tryptic restriction", { equateIl: true, tryptic: true }, [
            ["Search without the tryptic restriction", "/spa/MDGTEYIIVK?equate=true"]
        ]],
        ["both, each of which keeps the other setting", { equateIl: false, tryptic: true }, [
            ["Search with I and L equated", "/spa/MDGTEYIIVK?equate=true&tryptic=true"], ["Search without the tryptic restriction", "/spa/MDGTEYIIVK?equate=false"]
        ]]
    ])("offers for a peptide without a match %s", async (_, settings, links) => {
        const { wrapper } = await mountReport({}, settings);

        expect(wrapper.get("h2").text()).toBe("No UniProt entry contains MDGTEYIIVK");
        expect(actions(wrapper)).toEqual(links);
        expect(page.headers.value).toEqual([]);
    });
});
