// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent from "../../../../tests/unit/mountComponent";
import FigureDownload from "./FigureDownload.vue";

const downloadSvg = vi.fn(async (_image: Element, _name: string) => true);
vi.mock("@/composables/useSvgDownload", () => ({ default: () => ({ downloadSvg }) }));

const save = async (html: string) => {
    const figure = document.createElement("div");
    figure.innerHTML = html;
    const { page } = await mountComponent(FigureDownload, { figure: () => figure, name: "microbes" });
    await page.get("button").trigger("click");
    await flushPromises();
    await page.findAll("[role=menuitem]")[0].trigger("click");
    await flushPromises();
};

describe("FigureDownload", () => {
    beforeEach(() => {
        downloadSvg.mockClear();
    });

    it("saves the figure under its name", async () => {
        await save("<p>Bacteria</p>");

        expect(downloadSvg).toHaveBeenCalledWith(expect.any(SVGSVGElement), "unipept_microbes.svg");
    });

    it.each(["progressbar", "alert"])("saves nothing while a part of the figure is not there (%s)", async role => {
        await save(`<div role='${role}'></div>`);

        expect(downloadSvg).not.toHaveBeenCalled();
    });
});
