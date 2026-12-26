// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { VImg, VSelect } from "vuetify/components";
import mountComponent from "../../../tests/unit/mountComponent";
import DownloadImage from "./DownloadImage.vue";

const saves = vi.hoisted(() => ({ downloadSvg: vi.fn(), downloadHtmlAsSvg: vi.fn(), downloadPng: vi.fn(), downloadDomPng: vi.fn() }));
const toSvg = vi.hoisted(() => vi.fn());

vi.mock("@/composables/useSvgDownload", () => ({ default: () => saves }));
vi.mock("@/composables/usePngDownload", () => ({ default: () => saves }));
vi.mock("html-to-image", () => ({ toSvg }));

const SVG = '<svg viewBox="0 0 300 200"><text>Bacteria – 1 200</text></svg>';

/** The dialog of an image, open. */
const openDialog = async (image: Element | string = SVG) => {
    if (typeof image === "string") {
        document.body.insertAdjacentHTML("beforeend", image);
        image = document.body.lastElementChild!;
    }
    const { page, props, wrapper } = await mountComponent(DownloadImage, { modelValue: false, image, filename: "tree" });
    props.modelValue = true;
    await flushPromises();
    const button = () => page.findAll("button").find(element => element.text() === "Download")!;
    return {
        image,
        text: () => page.text(),
        preview: () => wrapper.findComponent(VImg).exists() ? decodeURIComponent(wrapper.getComponent(VImg).props("src") as string) : undefined,
        isOpen: () => props.modelValue,
        reopen: async () => {
            props.modelValue = false;
            await flushPromises();
            props.modelValue = true;
            await flushPromises();
        },
        button,
        pick: async (label: string, value: string) => {
            await wrapper.findAllComponents(VSelect).find(select => select.props("label") === label)!.setValue(value);
            await flushPromises();
        },
        download: async () => {
            await button().trigger("click");
            await flushPromises();
        }
    };
};

describe("DownloadImage", () => {
    beforeEach(() => {
        Object.values(saves).forEach(save => save.mockReset().mockResolvedValue(true));
        toSvg.mockReset().mockResolvedValue("data:image/svg+xml,html");
    });
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("shows the image, saves it as an SVG and closes", async () => {
        const dialog = await openDialog();
        expect(dialog.preview()).toContain("Bacteria – 1 200");

        await dialog.download();

        expect(saves.downloadSvg.mock.calls).toEqual([[dialog.image, "tree.svg"]]);
        expect(dialog.isOpen()).toBe(false);
    });

    it("saves a PNG at the chosen scale, and says its size", async () => {
        const dialog = await openDialog();

        await dialog.pick("Image format", "PNG");
        await dialog.pick("Scaling factor", "400%");
        expect(dialog.text()).toContain("a resolution of 1200 x 800 pixels");
        await dialog.download();

        expect(saves.downloadPng.mock.calls).toEqual([[dialog.image, "tree.png", 4]]);
        expect(saves.downloadSvg).not.toHaveBeenCalled();
    });

    it("saves a chart that is HTML, such as the heatmap, in both formats", async () => {
        const dialog = await openDialog("<div>Heatmap</div>");
        expect(dialog.preview()).toBe("data:image/svg+xml,html");

        await dialog.download();
        expect(saves.downloadHtmlAsSvg.mock.calls).toEqual([[dialog.image, "tree.svg"]]);

        await dialog.pick("Image format", "PNG");
        await dialog.download();
        expect(saves.downloadDomPng.mock.calls).toEqual([[dialog.image, "tree.png", 1]]);
    });

    it("stays open with the chosen format when the save is cancelled", async () => {
        const dialog = await openDialog();
        await dialog.pick("Image format", "PNG");
        saves.downloadPng.mockResolvedValue(false);

        await dialog.download();

        expect(dialog.isOpen()).toBe(true);
        expect(dialog.text()).toContain("a resolution of 300 x 200 pixels");
    });

    it("can save an image without a preview, and tries the preview again when it opens again", async () => {
        toSvg.mockRejectedValueOnce(new Error("A font is missing."));
        const dialog = await openDialog("<div>Heatmap</div>");
        expect(dialog.text()).toContain("The preview of this image cannot be shown, but the image can still be downloaded.");
        expect(dialog.preview()).toBeUndefined();
        expect(dialog.button().attributes("disabled")).toBeUndefined();

        await dialog.reopen();
        expect(dialog.preview()).toBe("data:image/svg+xml,html");

        toSvg.mockRejectedValueOnce(new Error("A font is missing."));
        await dialog.reopen();
        expect(dialog.preview()).toBeUndefined();
    });

    it("cannot save an image that is not on the page", async () => {
        const dialog = await openDialog(document.createElementNS("http://www.w3.org/2000/svg", "svg"));

        expect(dialog.text()).toContain("The image is not on the page");
        expect(dialog.button().attributes("disabled")).toBeDefined();
    });
});
