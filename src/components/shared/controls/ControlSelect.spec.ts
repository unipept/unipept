// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { focused, names, type } from "../../../../tests/unit/mountComponent";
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
        // The arrow keys reach only the choices that can take the focus
        expect(list.findAll("[role=option]").map(option => option.attributes("tabindex"))).toEqual(["-1", undefined, "-1"]);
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

    describe("with a search field", () => {
        const long = [
            { type: "subheader" as const, title: "Fruit" },
            ...Array.from({ length: 8 }, (_, i) => ({ title: `Apple ${i + 1}`, value: i + 1 })),
            { type: "subheader" as const, title: "Trees" },
            ...Array.from({ length: 4 }, (_, i) => ({ title: `Oak ${i + 1}`, value: i + 11, disabled: i === 0 }))
        ];
        const search = async (mounted: Awaited<ReturnType<typeof mountSelect>>, text: string) => {
            await open(mounted);
            await type(mounted.page, "Search: Request", text);
            return mounted.page.get("[role=listbox]");
        };

        it("starts with the focus in the field, and shows what matches with its heading", async () => {
            const mounted = await mountSelect({ items: long, searchable: true });
            await open(mounted);
            expect(focused()).toBe("Search: Request");
            expect(mounted.page.get("[role=dialog]").find("[role=listbox]").exists()).toBe(true);

            await type(mounted.page, "Search: Request", "OAK");

            const list = mounted.page.get("[role=listbox]");
            expect(names(list, "[role=presentation], [role=option]")).toEqual(["Trees", "Oak 1", "Oak 2", "Oak 3", "Oak 4"]);
        });

        it("takes the first possible choice with Enter, and starts empty the next time", async () => {
            const mounted = await mountSelect({ items: long, searchable: true });
            await search(mounted, "oak");

            await mounted.page.get("input").trigger("keydown", { key: "Enter" });
            expect(mounted.props.modelValue).toBe(12);
            expect(mounted.page.get("button").attributes("aria-expanded")).toBe("false");

            // Vuetify does not open a menu again within 50 ms after it closed
            await new Promise(resolve => setTimeout(resolve, 60));
            await open(mounted);
            expect(mounted.page.findAll("[role=option]")).toHaveLength(12);
        });

        it("also finds a choice by its keywords, and tells which one matches", async () => {
            const keywords = ["Syrup of apples (S1)", "Apple pie (S2)"];
            const mounted = await mountSelect({
                items: long.map(item => "value" in item && item.value > 11 ? { ...item, keywords } : item),
                searchable: true, searchPlaceholder: "Name or product"
            });
            const list = await search(mounted, "syrup");
            expect(mounted.page.get("input").attributes("placeholder")).toBe("Name or product");
            expect(names(list, "[role=option]").map(name => name.replace(/\s+/g, " ")))
                .toEqual(["Oak 2", "Oak 3", "Oak 4"].map(name => `${name} Syrup of apples (S1)`));

            // The title says enough when it matches itself
            await type(mounted.page, "Search: Request", "oak 2");
            expect(names(list, "[role=option]")).toEqual(["Oak 2"]);
        });

        it("says that nothing matches", async () => {
            const mounted = await mountSelect({ items: long, searchable: true });

            const list = await search(mounted, "pear");

            expect(list.text()).toBe("Nothing matches “pear”.");
            await mounted.page.get("input").trigger("keydown", { key: "Enter" });
            expect(mounted.props.modelValue).toBe(1);
        });

        it("has no field for a short list", async () => {
            const { page } = await mountSelect({ searchable: true });
            await page.get("button").trigger("click");
            await flushPromises();
            expect(page.find("input").exists()).toBe(false);
        });
    });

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
});
