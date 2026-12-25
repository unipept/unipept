import { beforeEach, describe, expect, it, vi } from "vitest";
import useReportCharts from "./useReportCharts";

const { downloadSvg, downloadPng } = vi.hoisted(() => ({ downloadSvg: vi.fn(), downloadPng: vi.fn() }));

vi.mock("@/composables/useSvgDownload", () => ({ default: () => ({ downloadSvg }) }));
vi.mock("@/composables/usePngDownload", () => ({ default: () => ({ downloadPng }) }));

const image = {} as SVGSVGElement;

describe("useReportCharts", () => {
    beforeEach(() => {
        downloadSvg.mockReset();
        downloadPng.mockReset();
    });

    it("saves an SVG under the name", async () => {
        await useReportCharts().saveImage(image, "icicle", { type: "svg" });

        expect(downloadSvg.mock.calls).toEqual([[image, "icicle.svg"]]);
        expect(downloadPng).not.toHaveBeenCalled();
    });

    it("saves a PNG under the name at its scale", async () => {
        await useReportCharts().saveImage(image, "icicle", { type: "png", scale: 4 });

        expect(downloadPng.mock.calls).toEqual([[image, "icicle.png", 4]]);
        expect(downloadSvg).not.toHaveBeenCalled();
    });

    it("fails without a chart, so that the menu shows the failure", async () => {
        await expect(useReportCharts().saveImage(undefined, "icicle", { type: "svg" })).rejects.toThrow("The chart has no image.");
    });
});
