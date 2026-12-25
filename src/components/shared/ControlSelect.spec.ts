// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { focused, names } from "../../../tests/unit/mountComponent";
import ControlSelect from "./ControlSelect.vue";

const items = [
    { type: "subheader" as const, title: "Examples" },
    { title: "One peptide", value: 1 },
    { title: "Two peptides", value: 2, disabled: true },
    { type: "divider" as const },
    { title: "Your own input…", value: 3 }
];

const mountSelect = (props: Record<string, unknown> = {}) =>
    mountComponent(ControlSelect, { modelValue: 1, items, ariaLabel: "Request", ...props });

const open = async ({ page }: Awaited<ReturnType<typeof mountSelect>>) => {
    await page.get("button").trigger("click");
    await flushPromises();
    return page.get("[role=listbox]");
};

describe("ControlSelect", () => {
    it("is a button named after its label and the chosen value", async () => {
        const { page } = await mountSelect({ modelValue: 3 });

        expect(page.get("button").text()).toBe("Your own input…");
        expect(page.get("button").attributes()).toMatchObject({
            "aria-label": "Request, Your own input…", "aria-haspopup": "listbox", "aria-expanded": "false"
        });
    });

    it("shows no value when the model is not a choice", async () => {
        const { page } = await mountSelect({ modelValue: 9 });

        expect(page.get("button").text()).toBe("");
        expect(page.get("button").attributes("aria-label")).toBe("Request");
    });

    it("takes the given width, or that of its parent", async () => {
        expect((await mountSelect({ width: 240 })).wrapper.attributes()).toMatchObject({
            style: expect.stringContaining("--control-width: 240px"), "data-width": "240"
        });
        expect((await mountSelect()).wrapper.attributes("data-width")).toBeUndefined();
    });

    it("opens a list of its choices, with the focus on the chosen one", async () => {
        const mounted = await mountSelect({ modelValue: 3 });
        const list = await open(mounted);

        expect(list.attributes("aria-label")).toBe("Request");
        expect(mounted.page.get("button").attributes("aria-controls")).toBe(list.attributes("id"));
        expect(names(list, "[role=option]")).toEqual(["One peptide", "Two peptides", "Your own input…"]);
        expect(names(list, "[aria-selected=true]")).toEqual(["Your own input…"]);
        expect(list.findAll(".mdi-check")).toHaveLength(1);
        expect(list.find("[aria-selected=true] .mdi-check").exists()).toBe(true);
        expect(list.get("[role=presentation]").text()).toBe("Examples");
        expect(list.findAll("[role=separator]")).toHaveLength(1);
        expect(focused()).toBe("Your own input…");
    });

    it.each([["a click", "click", {}], ["Enter", "keydown", { key: "Enter" }], ["Space", "keydown", { key: " " }]])(
        "takes a choice with %s, closes, and gives the focus back to the button",
        async (_, event, options) => {
            const mounted = await mountSelect();

            await (await open(mounted)).findAll("[role=option]")[2].trigger(event, options);

            expect(mounted.props.modelValue).toBe(3);
            expect(mounted.page.get("button").attributes("aria-expanded")).toBe("false");
            expect(focused()).toBe("Request, Your own input…");
        }
    );

    it("does nothing on a click on a disabled choice", async () => {
        const mounted = await mountSelect();
        const disabled = (await open(mounted)).findAll("[role=option]")[1];
        expect(disabled.attributes("aria-disabled")).toBe("true");

        // The wrapper does not click on a disabled element, so the test clicks on the element itself
        (disabled.element as HTMLElement).click();
        await flushPromises();

        expect(mounted.props.modelValue).toBe(1);
        expect(mounted.page.get("button").attributes("aria-expanded")).toBe("true");
    });

    it("closes with Escape without a choice", async () => {
        const mounted = await mountSelect();
        await open(mounted);

        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        await flushPromises();

        expect(mounted.page.get("button").attributes("aria-expanded")).toBe("false");
        expect(mounted.props.modelValue).toBe(1);
    });
});
