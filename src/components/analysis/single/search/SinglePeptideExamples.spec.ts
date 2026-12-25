// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import mountComponent from "../../../../../tests/unit/mountComponent";
import { routerAt } from "../../../../../tests/unit/renderComponent";
import SinglePeptideExamples from "./SinglePeptideExamples.vue";

const mountExamples = async (props = {}) => (await mountComponent(SinglePeptideExamples, props, {}, [await routerAt("/spa")])).page;

describe("SinglePeptideExamples", () => {
    it("links each example to its result with I and L equated", async () => {
        const page = await mountExamples();

        expect(page.findAll("a").map(link => [link.text(), link.attributes("href")])).toEqual([
            ["VVGLSTLPEIYEKspecific", "/spa/VVGLSTLPEIYEK?equate=true"], ["AALTERbroad", "/spa/AALTER?equate=true"]
        ]);
    });

    it("starts no search while a peptide is analysed", async () => {
        const page = await mountExamples({ disabled: true });

        expect(page.findAll(".v-chip--disabled")).toHaveLength(2);
    });
});
