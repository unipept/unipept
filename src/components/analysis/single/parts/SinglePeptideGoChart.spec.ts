// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { type Page } from "../../../../../tests/unit/mountComponent";
import SinglePeptideGoChart from "./SinglePeptideGoChart.vue";

const { process } = vi.hoisted(() => ({ process: vi.fn() }));

vi.mock("@/composables/communication/quick-go/useQuickGo", () => ({ default: () => ({ process }) }));

const term = (code: string, name: string, count: number) => ({ code, name, count, url: `https://example.org/${code}` });
const terms = [term("GO:1", "folding", 4), term("GO:2", "binding", 3), term("GO:3", "cytosol", 1), term("GO:4", "transport", 1)];
const small = new Blob(["small"], { type: "image/png" });
const large = new Blob(["large"], { type: "image/png" });

/** QuickGO answers with a small chart without the key, and with a large chart with it. */
const answers = (withoutKey: () => Promise<Blob>, withKey: () => Promise<Blob>) =>
    process.mockImplementation((url: string) => url.endsWith("showKey=true") ? withKey() : withoutKey());

const mountChart = async () => {
    const mounted = await mountComponent(SinglePeptideGoChart, { terms, namespace: "Biological process" });
    await flushPromises();
    return mounted;
};

const enlarge = async (page: Page) => {
    await page.get('[aria-label="Enlarge the QuickGO chart"]').trigger("click");
    await flushPromises();
};
/** Closes the dialog. */
const close = async (page: Page) => {
    await page.get('[aria-label="Close"]').trigger("click");
    await flushPromises();
};

describe("SinglePeptideGoChart", () => {
    beforeEach(() => {
        process.mockReset();
        vi.spyOn(URL, "createObjectURL").mockImplementation(blob => `blob:${blob === large ? "large" : "small"}`);
        vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("asks for the small chart of the three most frequent terms, and for the large one when it opens", async () => {
        answers(async () => small, async () => large);
        const { page } = await mountChart();
        expect(process.mock.calls).toEqual([[expect.stringMatching(/\/GO:1,GO:2,GO:3\/chart\?showKey=false$/)]]);
        expect(page.get(".spa-go-chart__thumb-image").attributes("src")).toBe("blob:small");

        await enlarge(page);
        expect(process.mock.calls.slice(1)).toEqual([[expect.stringMatching(/\/GO:1,GO:2,GO:3\/chart\?showKey=true$/)]]);
        expect(page.get(".spa-go-chart__subtitle").text()).toBe("Biological process · the 3 most frequent terms and their ancestors");
        expect(page.get(".spa-go-chart__image").attributes()).toMatchObject({
            src: "blob:large", alt: "QuickGO chart of folding, binding, cytosol and their ancestors"
        });
        expect(page.findAll(".spa-go-chart__term").map(line => line.text()))
            .toEqual(["GO:1folding4 proteins", "GO:2binding3 proteins", "GO:3cytosol1 protein"]);

        expect(page.findAll(".spa-go-chart__term a").map(link => link.attributes("href")))
            .toEqual(["https://example.org/GO:1", "https://example.org/GO:2", "https://example.org/GO:3"]);

        await close(page);
        await enlarge(page);
        expect(process).toHaveBeenCalledTimes(2);
    });

    it.each([
        ["does not answer", async () => Promise.reject(new Error("no connection"))],
        ["answers with an error page", async () => new Blob(["<html>"], { type: "text/html" })]
    ])("says that there is no chart when QuickGO %s", async (_, answer) => {
        answers(answer, answer);
        const { page } = await mountChart();

        expect(page.text()).toContain("The QuickGO chart is not available");
        expect(page.find('[aria-label="Enlarge the QuickGO chart"]').exists()).toBe(false);
    });

    it("says that there is no chart when an image is broken", async () => {
        answers(async () => small, async () => large);
        const { page } = await mountChart();
        await enlarge(page);

        await page.get(".spa-go-chart__image").trigger("error");
        expect(page.get(".spa-go-chart__panel").text()).toContain("The QuickGO chart is not available.");

        await page.get(".spa-go-chart__thumb-image").trigger("error");
        expect(page.find('[aria-label="Enlarge the QuickGO chart"]').exists()).toBe(false);
    });

    it("links to QuickGO when only the large chart fails, and asks again when it opens again", async () => {
        answers(async () => small, async () => Promise.reject(new Error("500")));
        const { page } = await mountChart();
        await enlarge(page);
        expect(page.get(".spa-go-chart__panel").text()).toMatch(/^The QuickGO chart is not available\. +Open in QuickGO$/);
        expect(page.get(".spa-go-chart__panel a").attributes("href")).toMatch(/goId=GO:1,GO:2,GO:3$/);

        answers(async () => small, async () => large);
        await close(page);
        await enlarge(page);

        expect(page.get(".spa-go-chart__image").attributes("src")).toBe("blob:large");
    });

    it("frees both images when it leaves the page, and a broken one when it asks again", async () => {
        answers(async () => small, async () => large);
        const { page, unmount } = await mountChart();
        await enlarge(page);
        await page.get(".spa-go-chart__image").trigger("error");
        await close(page);
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
        await enlarge(page);
        expect(vi.mocked(URL.revokeObjectURL).mock.calls).toEqual([["blob:large"]]);

        unmount();
        expect(vi.mocked(URL.revokeObjectURL).mock.calls.slice(1)).toEqual([["blob:small"], ["blob:large"]]);
    });

    it("drops a chart that comes after it left the page", async () => {
        let send = (_: Blob) => {};
        answers(async () => small, () => new Promise(resolve => send = resolve));
        const { page, unmount } = await mountChart();
        await enlarge(page);

        unmount();
        send(large);
        await flushPromises();
        expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    });
});
