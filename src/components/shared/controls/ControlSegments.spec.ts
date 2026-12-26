// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { focused, names, segments } from "../../../../tests/unit/mountComponent";
import ControlSegments from "./ControlSegments.vue";

const items = [
    { value: "process", title: "Biological process", count: 2 },
    { value: "component", title: "Cellular component", count: 0 },
    { value: "function", title: "Molecular function", count: 1234 }
];

const mountSwitch = (props: Record<string, unknown> = {}) =>
    mountComponent(ControlSegments, { modelValue: "function", items, ariaLabel: "GO namespace", ...props });

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ControlSegments", () => {
    it("shows a segment per view with its count, and the chosen view pressed", async () => {
        const { page } = await mountSwitch();

        expect(page.get("[role=group]").attributes("aria-label")).toBe("GO namespace");
        expect(segments(page)).toEqual([["Biological process 2", false], ["Cellular component 0", false], ["Molecular function 1 234", true]]);
    });

    it("shows only the title of a view without a count", async () => {
        const { page, props } = await mountSwitch({ modelValue: "tree", items: [{ value: "table", title: "Table" }, { value: "tree", title: "Tree" }] });
        expect(segments(page)).toEqual([["Table", false], ["Tree", true]]);

        props.collapsed = true;
        await flushPromises();
        expect(page.get("button").text()).toBe("Tree");
    });

    it("goes to the view that is clicked, and stays on it after another click", async () => {
        const { page, props } = await mountSwitch();
        const process = page.findAll("button")[0];

        await process.trigger("click");
        expect(props.modelValue).toBe("process");
        expect(process.attributes("aria-pressed")).toBe("true");

        await process.trigger("click");
        expect(props.modelValue).toBe("process");
    });

    it("dims a view without entries, which can still be chosen", async () => {
        const { page, props } = await mountSwitch();
        const dimmed = page.findAll(".control-segments__empty");

        expect(dimmed.map(button => button.text())).toEqual([expect.stringContaining("Cellular component")]);
        await dimmed[0].trigger("click");
        expect(props.modelValue).toBe("component");
    });

    it("is a select with the counts in the titles when collapsed", async () => {
        const { page, props } = await mountSwitch({ collapsed: true });
        expect(page.find("[role=group]").exists()).toBe(false);

        await page.get("button").trigger("click");
        await flushPromises();
        expect(names(page, "[role=option]").map(name => name?.replace(/\s/g, " ")))
            .toEqual(["Biological process (2)", "Cellular component (0)", "Molecular function (1 234)"]);

        await page.get("[role=option]").trigger("click");
        expect(props.modelValue).toBe("process");
    });

    it("keeps the focus when it collapses and when it expands", async () => {
        const { page, props } = await mountSwitch();
        page.findAll<HTMLElement>("button")[2].element.focus();

        props.collapsed = true;
        await flushPromises();
        expect(focused()).toMatch(/^GO namespace, Molecular function/);

        props.collapsed = false;
        await flushPromises();
        expect(focused()).toMatch(/^Molecular function/);
    });

    it("does not take the focus from another element when it collapses", async () => {
        const { props } = await mountSwitch();
        (document.activeElement as HTMLElement | null)?.blur();

        props.collapsed = true;
        await flushPromises();

        expect(document.activeElement).toBe(document.body);
    });

    it("gives the width of all segments, also while it is collapsed", async () => {
        vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(400);
        const { wrapper, props } = await mountSwitch();
        expect(wrapper.attributes("data-width")).toBe("402");

        props.collapsed = true;
        await flushPromises();
        expect(wrapper.attributes("data-width")).toBe("402");
    });

    it("gives the new width when the views change", async () => {
        const width = vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(400);
        const { wrapper, props } = await mountSwitch();

        width.mockReturnValue(300);
        props.items = items.slice(1);
        await flushPromises();

        expect(wrapper.attributes("data-width")).toBe("302");
    });
});
