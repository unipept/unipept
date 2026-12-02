import { describe, expect, it } from "vitest";
import renderComponent from "../../../tests/unit/renderComponent";
import ControlSwitch from "./ControlSwitch.vue";

const items = [
    { value: "process", title: "Biological process", count: 2 },
    { value: "component", title: "Cellular component", count: 0 },
    { value: "function", title: "Molecular function", count: 1234 }
];

describe("ControlSwitch", () => {
    it("shows a segment per view, with its count, and the chosen view active", async () => {
        const html = await renderComponent(ControlSwitch, { modelValue: "function", items, ariaLabel: "GO namespace" });

        expect(html).toContain('aria-label="GO namespace"');
        const segments = [...html.matchAll(/<button type="button" class="([^"]*)"[^>]*value="([^"]+)"[\s\S]*?<\/button>/g)];
        expect(segments.map(segment => segment[2])).toEqual(["process", "component", "function"]);
        expect(segments.map(segment => segment[1].includes("v-btn--active"))).toEqual([false, false, true]);
        expect(segments[2][0]).toMatch(/Molecular function <b class="control-switch__count"[^>]*>1\s234<\/b>/);
    });

    it("dims a view without entries, which can still be chosen", async () => {
        const html = await renderComponent(ControlSwitch, { modelValue: "process", items });
        const empty = html.match(/<button type="button" class="([^"]*)"[^>]*value="component"[^>]*>/)!;

        expect(empty[1]).toContain("control-switch__empty");
        expect(empty[0]).not.toContain("disabled");
    });

    it("is a select with the counts in the titles when collapsed", async () => {
        const html = await renderComponent(ControlSwitch, { modelValue: "function", items, collapsed: true, ariaLabel: "GO namespace" });

        expect(html).not.toContain("v-btn-toggle");
        expect(html).toContain('aria-haspopup="listbox"');
        expect(html).toMatch(/aria-label="GO namespace, Molecular function \(1\s234\)"/);
    });
});
