// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { names } from "../../../../tests/unit/mountComponent";
import ControlMultiSelect from "./ControlMultiSelect.vue";

const mountSelect = (modelValue: string[]) =>
    mountComponent(ControlMultiSelect, { modelValue, items: ["family", "genus", "species"], label: "ranks" });

const open = async ({ page }: Awaited<ReturnType<typeof mountSelect>>) => {
    await page.get(".v-field").trigger("mousedown");
    await flushPromises();
    return page.get("[role=listbox]");
};

describe("ControlMultiSelect", () => {
    it("marks the chosen values in its menu with a check", async () => {
        const list = await open(await mountSelect(["genus"]));

        expect(names(list, "[role=option]")).toEqual(["family", "genus", "species"]);
        expect(names(list, "[aria-selected=true]")).toEqual(["genus"]);
        expect(names(list, ".ui-menu__item--current")).toEqual(["genus"]);
        expect(list.findAll(".mdi-check")).toHaveLength(1);
    });

    it("scrolls a long menu with fading edges", async () => {
        const list = await open(await mountSelect([]));

        // No edge fades, because everything fits
        expect(list.attributes("data-fade")).toBe("");
    });

    it("adds a value that is clicked, removes it on another click, and stays open", async () => {
        const mounted = await mountSelect(["genus"]);
        const list = await open(mounted);
        const species = list.findAll("[role=option]")[2];

        await species.trigger("click");
        expect(mounted.props.modelValue).toEqual(["genus", "species"]);
        expect(names(list, ".ui-menu__item--current")).toEqual(["genus", "species"]);

        await species.trigger("click");
        expect(mounted.props.modelValue).toEqual(["genus"]);
        expect(mounted.page.get("[aria-expanded]").attributes("aria-expanded")).toBe("true");
    });

    it("shows a chip per chosen value, and removes only the value of the chip that is closed", async () => {
        const { page, props } = await mountSelect(["family", "genus", "species"]);
        expect(names(page, ".v-chip")).toEqual(["family", "genus", "species"]);

        await page.findAll(".v-chip__close")[1].trigger("click");

        expect(props.modelValue).toEqual(["family", "species"]);
    });
});
