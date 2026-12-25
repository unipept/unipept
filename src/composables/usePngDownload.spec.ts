import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePngDownload from "./usePngDownload";

const { saveBlobAs, logDownloadVisualization, toPng } = vi.hoisted(() => ({ saveBlobAs: vi.fn(), logDownloadVisualization: vi.fn(), toPng: vi.fn() }));

vi.mock("@/composables/useBlobDownload", () => ({ default: () => ({ saveBlobAs }) }));
vi.mock("@/logic/communicators/analytics/AnalyticsCommunicator", () => ({
    default: class {
        logDownloadVisualization = logDownloadVisualization;
    }
}));
vi.mock("html-to-image", () => ({ toPng }));

const png = new Blob(["png"], { type: "image/png" });

/** A canvas that gives the PNG, with what is drawn on it. */
const fakeCanvas = (blob: Blob | null = png) => {
    const context = { scale: vi.fn(), drawImage: vi.fn() };
    return { width: 0, height: 0, context, getContext: () => context, toBlob: (done: (blob: Blob | null) => void) => done(blob) };
};

/** An SVG of 300 by 200 pixels. */
class FakeSvg {
    viewBox = { baseVal: { width: 300, height: 200 } };
}
const svg = new FakeSvg() as unknown as SVGElement;

/** The parts of a browser that draw an image, which the test environment does not have. */
const stubBrowser = (canvas = fakeCanvas(), loads = true) => {
    vi.stubGlobal("SVGSVGElement", FakeSvg);
    vi.stubGlobal("XMLSerializer", class {
        serializeToString = () => "<svg></svg>";
    });
    vi.stubGlobal("Image", class {
        onload = () => {};
        onerror = (_: Error) => {};
        set src(_: string) {
            queueMicrotask(() => loads ? this.onload() : this.onerror(new Error("The image cannot be drawn.")));
        }
    });
    vi.stubGlobal("document", { createElement: () => canvas });
    return canvas;
};

describe("usePngDownload", () => {
    beforeEach(() => {
        saveBlobAs.mockReset().mockResolvedValue(true);
        logDownloadVisualization.mockReset();
    });
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("draws an SVG at its scale, saves it and logs the download", async () => {
        const canvas = stubBrowser();
        const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");

        await expect(usePngDownload().downloadPng(svg, "tree.png", 4)).resolves.toBe(true);

        expect([canvas.width, canvas.height]).toEqual([1200, 800]);
        expect(canvas.context.scale).toHaveBeenCalledWith(4, 4);
        expect(canvas.context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 300, 200);
        expect(saveBlobAs).toHaveBeenCalledWith(png, "tree.png");
        expect(logDownloadVisualization).toHaveBeenCalledWith("tree.png", "png", "svg");
        expect(revokeObjectURL).toHaveBeenCalledOnce();
    });

    it("saves an HTML element at its scale", async () => {
        toPng.mockResolvedValue("data:image/png;base64,cG5n");

        await expect(usePngDownload().downloadDomPng({} as HTMLElement, "heatmap.png", 2)).resolves.toBe(true);

        expect(toPng.mock.calls[0][1]).toMatchObject({ pixelRatio: 2 });
        const [blob, name] = saveBlobAs.mock.calls[0];
        expect([name, blob.type, await blob.text()]).toEqual(["heatmap.png", "image/png", "png"]);
        expect(logDownloadVisualization).toHaveBeenCalledWith("heatmap.png", "png", "html");
    });

    it("saves a canvas", async () => {
        await expect(usePngDownload().downloadCanvasPng(fakeCanvas() as unknown as HTMLCanvasElement, "map.png")).resolves.toBe(true);

        expect(saveBlobAs).toHaveBeenCalledWith(png, "map.png");
        expect(logDownloadVisualization).toHaveBeenCalledWith("map.png", "png", "canvas");
    });

    it("tells that a save is cancelled, and does not log it", async () => {
        stubBrowser();
        toPng.mockResolvedValue("data:image/png;base64,cG5n");
        saveBlobAs.mockResolvedValue(false);

        await expect(usePngDownload().downloadPng(svg, "tree.png")).resolves.toBe(false);
        await expect(usePngDownload().downloadDomPng({} as HTMLElement)).resolves.toBe(false);
        await expect(usePngDownload().downloadCanvasPng(fakeCanvas() as unknown as HTMLCanvasElement)).resolves.toBe(false);

        expect(logDownloadVisualization).not.toHaveBeenCalled();
    });

    it("fails when the browser gives no PNG", async () => {
        stubBrowser(fakeCanvas(null));

        await expect(usePngDownload().downloadPng(svg)).rejects.toThrow("Could not create PNG blob!");
        await expect(usePngDownload().downloadCanvasPng(fakeCanvas(null) as unknown as HTMLCanvasElement)).rejects.toThrow("Could not create PNG blob!");
        expect(saveBlobAs).not.toHaveBeenCalled();
    });

    it("fails when the browser cannot draw the SVG", async () => {
        stubBrowser(fakeCanvas(), false);

        await expect(usePngDownload().downloadPng(svg)).rejects.toThrow("cannot be drawn");
        expect(saveBlobAs).not.toHaveBeenCalled();
    });
});
