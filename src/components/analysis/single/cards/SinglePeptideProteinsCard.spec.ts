// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import mountComponent, { chooseIn, rowNames, type } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../../tests/unit/reportFakes";
import SinglePeptideProteinsCard from "./SinglePeptideProteinsCard.vue";

const download = vi.hoisted(() => vi.fn());

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/composables/useCsvDownload", async original => ({ ...await original<object>(), default: () => ({ download }) }));

const mountCard = (count: number, data = {}) => {
    const pinia = ontologyWith();
    const proteins = Array.from({ length: count }, (_, i) => fakeProtein(`P${i}`, 2));
    return mountComponent(SinglePeptideProteinsCard, { assay: fakePeptideAssay({ proteins, data }) }, {}, [pinia]);
};

describe("SinglePeptideProteinsCard", () => {
    beforeEach(() => {
        download.mockReset().mockResolvedValue(true);
    });

    it("names the number of proteins", async () => {
        const { page } = await mountCard(4);

        expect(page.get("h2#proteins").text()).toBe("Matched proteins");
        expect(page.get(".report-card__result").text()).toBe("4 UniProt entries");
    });

    it("says that there are more proteins than the API returned", async () => {
        const { page } = await mountCard(4, { cutoffUsed: true });

        expect(page.get(".report-card__result").text()).toBe("More than 4 UniProt entries");
    });

    it("filters the list, and downloads the proteins of all pages that the filter shows", async () => {
        const { page } = await mountCard(18);

        await type(page, "Filter the matched proteins", "P1");
        expect(rowNames(page)).toEqual(["Protein P1", "Protein P10", "Protein P11", "Protein P12", "Protein P13"]);

        await chooseIn(page, "Download the table", "Comma");
        const [rows, name, separator] = download.mock.calls[0];
        expect(name).toBe("unipept_MDGTEYIIVK_proteins_table.csv");
        expect(separator).toBe(",");
        // The header, and P1 with P10 to P17
        expect(rows).toHaveLength(1 + 9);
    });
});
