import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlDownloadMenu from "./ControlDownloadMenu.vue";
import ControlImageDownloadMenu from "./ControlImageDownloadMenu.vue";
import ControlTableDownloadMenu from "./ControlTableDownloadMenu.vue";

const button = (html: string) => html.match(/<button[^>]*aria-haspopup="menu"[^>]*>/)![0];

describe("ControlDownloadMenu", () => {
    it("is an icon button named after its label that opens a menu, with an empty announcement", async () => {
        const html = await renderComponent(ControlDownloadMenu, { choices: () => [], save: async () => {}, label: "Download as image" });

        expect(button(html)).toContain('aria-label="Download as image"');
        expect(button(html)).toContain('aria-expanded="false"');
        expect(button(html)).not.toContain("disabled");
        expect(html).toMatch(/<i class="mdi-download mdi/);
        expect(html).toMatch(/<span class="d-sr-only" aria-live="polite"[^>]*><\/span>/);
    });

    it("can be disabled, and takes another icon", async () => {
        const html = await renderComponent(ControlDownloadMenu, {
            choices: () => [], save: async () => {}, label: "Download as image", disabled: true, icon: "unipept:image-download"
        });

        expect(button(html)).toContain("disabled");
        expect(html).toContain("unipept-icon-image-download");
    });

    it("has the label and the icon of an image or a table download in its wrappers", async () => {
        const image = await renderComponent(ControlImageDownloadMenu, { image: () => undefined, save: async () => {} });
        const table = await renderComponent(ControlTableDownloadMenu, { save: async () => {} });

        expect(button(image)).toContain('aria-label="Download as image"');
        expect(image).toContain("unipept-icon-image-download");
        expect(button(table)).toContain('aria-label="Download the table"');
        expect(table).toContain("unipept-icon-table-download");
    });
});
