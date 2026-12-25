// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import mountComponent from "../../../../tests/unit/mountComponent";
import { routerAt } from "../../../../tests/unit/renderComponent";
import SinglePeptideAnalysisResultPage from "./SinglePeptideAnalysisResultPage.vue";

vi.mock("@/components/analysis/single/SinglePeptideReport.vue", () => ({
    default: {
        props: { peptide: String, equateIl: Boolean, tryptic: Boolean },
        setup: (props: object) => {
            const report = JSON.stringify(props);
            return () => report;
        }
    }
}));

const textAt = async (path: string) => {
    const router = await routerAt(path);
    const { wrapper } = await mountComponent(SinglePeptideAnalysisResultPage, {}, {}, [router]);
    return { text: () => wrapper.text(), router };
};

describe("SinglePeptideAnalysisResultPage", () => {
    it.each([
        ["/spa/mdgteyiivk", { peptide: "MDGTEYIIVK", equateIl: false, tryptic: false }],
        ["/spa/AALTER?equate=true", { peptide: "AALTER", equateIl: true, tryptic: false }],
        ["/spa/AALTER?equate=false&tryptic=true", { peptide: "AALTER", equateIl: false, tryptic: true }]
    ])("shows the report of the address %s, in capitals", async (path, report) => {
        expect(JSON.parse((await textAt(path)).text())).toEqual(report);
    });

    it("says that a sequence is not a peptide", async () => {
        expect((await textAt("/spa/AB1")).text()).toMatch(/^This sequence is not a valid peptide/);
    });

    it("keeps its peptide when the address changes, while it fades out", async () => {
        const { text, router } = await textAt("/spa/AALTER");

        await router.push("/spa/MDGTEYIIVK");

        expect(JSON.parse(text()).peptide).toBe("AALTER");
    });
});
