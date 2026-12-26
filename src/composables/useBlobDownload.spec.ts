import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

const access = vi.hoisted(() => ({ isSupported: true, saveAs: vi.fn(), data: undefined as unknown }));

vi.mock("@vueuse/core", async importOriginal => ({
    ...await importOriginal<typeof import("@vueuse/core")>(),
    useFileSystemAccess: () => {
        const data = ref<unknown>();
        return {
            isSupported: ref(access.isSupported),
            data,
            saveAs: (options: unknown) => {
                access.data = data.value;
                return access.saveAs(options);
            }
        };
    }
}));

import useBlobDownload from "./useBlobDownload";

/** A document with a link that records its click, as the download without the file system access API needs. */
function stubDocument() {
    const link = { href: "", download: "", click: vi.fn() };
    const body = { appendChild: vi.fn(), removeChild: vi.fn() };
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("document", { createElement: () => link, body });
    vi.stubGlobal("URL", { createObjectURL: () => "blob:file", revokeObjectURL });
    return { link, body, revokeObjectURL };
}

describe("useBlobDownload", () => {
    const blob = new Blob(["data"], { type: "text/plain" });

    beforeEach(() => {
        access.isSupported = true;
        access.saveAs.mockReset();
        access.data = undefined;
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("saves the blob under the suggested name", async () => {
        access.saveAs.mockResolvedValue(undefined);

        await expect(useBlobDownload().saveBlobAs(blob, "file.txt")).resolves.toBe(true);
        expect(access.saveAs).toHaveBeenCalledWith({ suggestedName: "file.txt" });
        expect(access.data).toBe(blob);
    });

    it("takes a cancelled save dialog as nothing saved, not as a failure", async () => {
        access.saveAs.mockRejectedValue(new DOMException("The user aborted a request.", "AbortError"));

        await expect(useBlobDownload().saveBlobAs(blob, "file.txt")).resolves.toBe(false);
    });

    it("passes on another error", async () => {
        access.saveAs.mockRejectedValue(new DOMException("The file cannot be written.", "NotAllowedError"));

        await expect(useBlobDownload().saveBlobAs(blob, "file.txt")).rejects.toThrow("cannot be written");
    });

    it("downloads the blob through a link without the file system access API", async () => {
        access.isSupported = false;
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const { link, body, revokeObjectURL } = stubDocument();

        await expect(useBlobDownload().saveBlobAs(blob, "file.txt")).resolves.toBe(true);
        expect(link).toMatchObject({ href: "blob:file", download: "file.txt" });
        expect(link.click).toHaveBeenCalledOnce();
        // The link is on the page only for the click, and the URL is released
        expect(body.appendChild).toHaveBeenCalledBefore(link.click);
        expect(body.removeChild).toHaveBeenCalledWith(link);
        expect(revokeObjectURL).toHaveBeenCalledWith("blob:file");
        expect(access.saveAs).not.toHaveBeenCalled();
    });
});
