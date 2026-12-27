// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import mountComponent from "../../../../tests/unit/mountComponent";
import QuickAnalysisCard from "./QuickAnalysisCard.vue";

it("counts duplicate peptides, unless the user filters them", async () => {
    const onAnalyze = vi.fn();
    const { page } = await mountComponent(QuickAnalysisCard, { onAnalyze });
    const button = page.findAll("button").find(element => element.text() === "Analyze")!;
    await page.get("textarea").setValue("AALTER\nAALTER");

    await button.trigger("click");
    expect(onAnalyze).toHaveBeenLastCalledWith("AALTER\nAALTER", expect.objectContaining({ filter: false }));

    const label = page.findAll("label").find(element => element.text() === "Filter duplicate peptides")!;
    await page.get(`[id="${label.attributes("for")}"]`).setValue(true);
    await button.trigger("click");
    expect(onAnalyze).toHaveBeenLastCalledWith("AALTER\nAALTER", expect.objectContaining({ filter: true }));
});
