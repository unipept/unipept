// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { chooseIn, names, rowNames, type } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { annotationOf, ontologyWith } from "../../../../../tests/unit/reportFakes";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import SinglePeptideInterproCard from "./SinglePeptideInterproCard.vue";

const download = vi.hoisted(() => vi.fn());

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/composables/useCsvDownload", async original => ({ ...await original<object>(), default: () => ({ download }) }));

const functions = [
    { code: "IPR:IPR020818", name: "GroES chaperonin family", namespace: InterproNamespace.Family },
    { code: "IPR:IPR011032", name: "GroES-like superfamily", namespace: InterproNamespace.HomologousSuperfamily },
    { code: "IPR:IPR037124", name: "Chaperonin GroES domain superfamily", namespace: InterproNamespace.HomologousSuperfamily }
];
const ALL = { "IPR:IPR020818": 4, "IPR:IPR011032": 3, "IPR:IPR037124": 2 };

const mountCard = (annotations: Record<string, number> = ALL, annotated = 4) => {
    const pinia = ontologyWith({ functions });
    const assay = fakePeptideAssay({
        proteins: Array.from({ length: 4 }, (_, i) => fakeProtein(`P${i}`, 2)),
        data: { proteinCounts: { all: annotated, EC: 0, GO: 0, IPR: annotated }, annotations }
    });
    return mountComponent(SinglePeptideInterproCard, { annotation: annotationOf(assay, "interpro"), peptide: "MDGTEYIIVK" }, {}, [pinia]);
};

describe("SinglePeptideInterproCard", () => {
    beforeEach(() => {
        download.mockReset().mockResolvedValue(true);
    });

    it("shows all entries with their category, most proteins first", async () => {
        const { page } = await mountCard();

        expect(page.get("h3#interpro").text()).toBe("InterPro");
        expect(page.get(".report-card__result").text()).toBe("4 proteins · 3 entries");
        expect(names(page, ".docs-row a")).toEqual(["IPR:020818", "IPR:011032", "IPR:037124"]);
        expect(names(page, ".ranked-terms__detail")).toEqual(["family", "homologous superfamily", "homologous superfamily"]);
    });

    it("offers the categories with their number of entries, those without entries disabled", async () => {
        const { page } = await mountCard();

        await page.get('[aria-label^="InterPro category"]').trigger("click");
        await flushPromises();

        const options = page.findAll("[role=option]");
        expect(options).toHaveLength(1 + Object.values(InterproNamespace).length);
        expect(options.filter(option => option.attributes("aria-disabled") !== "true").map(option => option.text()))
            .toEqual(["All categories (3)", "Family (1)", "Homologous superfamily (2)"]);
    });

    it("shows and downloads the entries of a category that the filter shows", async () => {
        const { page } = await mountCard();

        await chooseIn(page, "InterPro category", "Homologous superfamily");
        expect(rowNames(page)).toEqual(["GroES-like superfamily", "Chaperonin GroES domain superfamily"]);

        await type(page, "Filter the InterPro entries", "domain");
        expect(rowNames(page)).toEqual(["Chaperonin GroES domain superfamily"]);

        await chooseIn(page, "Download the table", "Tab");
        expect(download.mock.calls).toEqual([[
            [["proteins", "ipr entry", "name"], ["2", "IPR:037124", "Chaperonin GroES domain superfamily"]], "unipept_MDGTEYIIVK_ipr_table.tsv", "\t"
        ]]);
    });

    it.each([
        ["the code on the page", "IPR:020818", ["GroES chaperonin family"]],
        ["the code of InterPro", "ipr020818", ["GroES chaperonin family"]],
        ["a category", "homologous", ["GroES-like superfamily", "Chaperonin GroES domain superfamily"]]
    ])("finds an entry by %s", async (_, filter, found) => {
        const { page } = await mountCard();

        await type(page, "Filter the InterPro entries", filter);

        expect(rowNames(page)).toEqual(found);
    });

    it("says that no entry matches the filter", async () => {
        const { page } = await mountCard();

        await type(page, "Filter the InterPro entries", "kinase");

        expect(page.get(".spa-report__empty").text()).toBe('No InterPro entry in this list matches "kinase"');
    });

    it("shows only the line when no matched protein has an InterPro entry", async () => {
        const { page } = await mountCard({}, 0);

        expect(page.get(".spa-report__empty").text()).toBe("No matched protein has an InterPro entry.");
        expect(page.find("button").exists()).toBe(false);
    });
});
