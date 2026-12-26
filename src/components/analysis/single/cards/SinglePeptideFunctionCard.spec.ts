// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import mountComponent from "../../../../../tests/unit/mountComponent";
import { routerAt } from "../../../../../tests/unit/renderComponent";
import { fakePeptideAssay, fakeProtein } from "../../../../../tests/unit/analysisFakes";
import { ontologyWith } from "../../../../../tests/unit/reportFakes";
import useReportAnnotations from "@/composables/useReportAnnotations";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import SinglePeptideFunctionCard from "./SinglePeptideFunctionCard.vue";

vi.mock("lru-cache-idb", () => import("../../../../../tests/unit/lruCacheIdbMock"));

describe("SinglePeptideFunctionCard", () => {
    it("shows the line of all annotations and a line per kind with a link to its card that keeps the query", async () => {
        const pinia = ontologyWith({ functions: [
            { code: "GO:0005524", name: "ATP binding", namespace: GoNamespace.MolecularFunction },
            { code: "GO:0006457", name: "protein folding", namespace: GoNamespace.BiologicalProcess }
        ] });
        const { annotations, functionLine } = useReportAnnotations(fakePeptideAssay({
            proteins: Array.from({ length: 4 }, (_, i) => fakeProtein(`P${i}`, 2)),
            data: {
                proteinCounts: { all: 3, EC: 0, GO: 3, IPR: 2 },
                annotations: { "GO:0005524": 3, "GO:0006457": 1, "IPR:IPR020818": 2 }
            }
        }));

        const { page } = await mountComponent(
            SinglePeptideFunctionCard,
            { annotations: annotations.value, functionLine: functionLine.value, proteins: 4 },
            {},
            [pinia, await routerAt("/spa/MDGTEYIIVK?equate=true")]
        );

        expect(page.get("h2#function").text()).toBe("Function");
        expect(page.get(".report-card__result").text()).toBe("3 of the 4 matched proteins have an annotation");
        expect(page.findAll("a").map(link => [link.attributes("href"), link.text()])).toEqual([
            ["/spa/MDGTEYIIVK?equate=true#go-terms", "GO terms"],
            ["/spa/MDGTEYIIVK?equate=true#ec-numbers", "EC numbers"],
            ["/spa/MDGTEYIIVK?equate=true#interpro", "InterPro"]
        ]);
        expect(page.findAll(".protein-share__text").map(text => text.text()))
            .toEqual(["3 proteins · 2 terms", "0 proteins · 0 numbers", "2 proteins · 1 entry"]);
        // The bars are the share of the four matched proteins
        expect(page.findAll(".protein-share__fill").map(bar => bar.attributes("style"))).toEqual(["width: 75%;", "width: 0%;", "width: 50%;"]);
        expect(page.get(".report-card__footer").text()).toBe("Each list has the terms on more than 5% of the proteins with an annotation of its kind.");
    });
});
