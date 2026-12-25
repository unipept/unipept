import { beforeEach, describe, expect, it, vi } from "vitest";

const saveBlobAs = vi.hoisted(() => vi.fn());
const logDownloadVisualization = vi.hoisted(() => vi.fn());

vi.mock("@/composables/useBlobDownload", () => ({ default: () => ({ saveBlobAs }) }));
vi.mock("@/logic/communicators/analytics/AnalyticsCommunicator", () => ({
    default: class {
        logDownloadVisualization = logDownloadVisualization;
    }
}));
vi.mock("html-to-image", () => ({
    toSvg: async () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent("<svg><text>Ø …</text></svg>")}`
}));

import useSvgDownload from "./useSvgDownload";

/** An SVG element as XMLSerializer sees it, and the serializer, which the test environment has not. */
function stubSvg(markup: string, attributes: string[] = []) {
    vi.stubGlobal("XMLSerializer", class {
        serializeToString() {
            return markup;
        }
    });
    return { hasAttribute: (name: string) => attributes.includes(name) } as unknown as SVGElement;
}

describe("useSvgDownload", () => {
    beforeEach(() => {
        saveBlobAs.mockReset();
        logDownloadVisualization.mockReset();
        vi.unstubAllGlobals();
    });

    it("saves the SVG as UTF-8 under the file name and logs the download", async () => {
        saveBlobAs.mockResolvedValue(true);

        await useSvgDownload().downloadSvg(stubSvg('<svg width="300"><text>…</text></svg>'), "icicle.svg");

        const [blob, name] = saveBlobAs.mock.calls[0];
        expect(name).toBe("icicle.svg");
        expect(blob.type).toBe("image/svg+xml;charset=utf-8");
        await expect(blob.text()).resolves.toBe('<svg width="300"><text>…</text></svg>');
        expect(logDownloadVisualization).toHaveBeenCalledWith("icicle.svg", "svg", "svg");
    });

    it("gives an SVG with a viewport the full width and height", async () => {
        saveBlobAs.mockResolvedValue(true);

        await useSvgDownload().downloadSvg(stubSvg('<svg width="300" height="200"></svg>', ["viewport"]));

        await expect(saveBlobAs.mock.calls[0][0].text()).resolves.toBe('<svg width="100%" height="100%"></svg>');
        expect(saveBlobAs.mock.calls[0][1]).toBe("image.svg");
    });

    it("logs nothing when the save is cancelled", async () => {
        saveBlobAs.mockResolvedValue(false);

        await expect(useSvgDownload().downloadSvg(stubSvg("<svg></svg>"), "tree.svg")).resolves.toBe(false);
        await expect(useSvgDownload().downloadHtmlAsSvg({} as HTMLElement)).resolves.toBe(false);

        expect(logDownloadVisualization).not.toHaveBeenCalled();
    });

    it("saves an HTML element as the SVG that html-to-image makes of it", async () => {
        saveBlobAs.mockResolvedValue(true);

        await useSvgDownload().downloadHtmlAsSvg({} as HTMLElement, "table.svg");

        await expect(saveBlobAs.mock.calls[0][0].text()).resolves.toBe("<svg><text>Ø …</text></svg>");
        expect(logDownloadVisualization).toHaveBeenCalledWith("table.svg", "svg", "html");
    });
});
