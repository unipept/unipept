// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import mountComponent, { rowNames, type } from "../../../../../tests/unit/mountComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../../tests/unit/reportFakes";
import SinglePeptideProteinsCard from "./SinglePeptideProteinsCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));

const mountCard = (count: number, data = {}) => {
    const pinia = ontologyWith();
    const proteins = Array.from({ length: count }, (_, i) => fakeProtein(`P${i}`, 2));
    return mountComponent(SinglePeptideProteinsCard, { assay: fakePeptideAssay({ proteins, data }) }, {}, [pinia]);
};

describe("SinglePeptideProteinsCard", () => {
    it("names the number of proteins", async () => {
        const { page } = await mountCard(4);

        expect(page.get("h2#proteins").text()).toBe("Matched proteins");
        expect(page.get(".report-card__result").text()).toBe("4 UniProt entries");
    });

    it("says that there are more proteins than the API returned", async () => {
        const { page } = await mountCard(4, { cutoffUsed: true });

        expect(page.get(".report-card__result").text()).toBe("More than 4 UniProt entries");
    });

    it("filters the list", async () => {
        const { page } = await mountCard(18);

        await type(page, "Filter the matched proteins", "P1");
        expect(rowNames(page)).toEqual(["Protein P1", "Protein P10", "Protein P11", "Protein P12", "Protein P13"]);
    });
});
