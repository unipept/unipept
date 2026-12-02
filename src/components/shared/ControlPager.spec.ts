import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlPager from "./ControlPager.vue";

const button = (html: string, label: string) => html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))![0];

describe("ControlPager", () => {
    it("shows the range of the first page and only a next page", async () => {
        const html = await renderComponent(ControlPager, { modelValue: 1, total: 12, size: 5 });

        expect(html).toMatch(/control-pager__range[^>]*>1–5 of 12</);
        expect(button(html, "Previous page")).toContain("disabled");
        expect(button(html, "Next page")).not.toContain("disabled");
    });

    it("ends the range of the last page at the number of rows, with only a previous page", async () => {
        const html = await renderComponent(ControlPager, { modelValue: 3, total: 12, size: 5 });

        expect(html).toMatch(/>11–12 of 12</);
        expect(button(html, "Previous page")).not.toContain("disabled");
        expect(button(html, "Next page")).toContain("disabled");
    });

    it("formats large numbers", async () => {
        expect(await renderComponent(ControlPager, { modelValue: 2, total: 10000, size: 5 })).toMatch(/>6–10 of 10\s000</);
    });
});
