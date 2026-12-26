// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { focused, type } from "../../../../../tests/unit/mountComponent";
import { routerAt } from "../../../../../tests/unit/renderComponent";
import SinglePeptideSearchBar from "./SinglePeptideSearchBar.vue";

const mountBar = async (props: Record<string, unknown> = {}) => {
    const router = await routerAt("/spa");
    const mounted = await mountComponent(SinglePeptideSearchBar, props, {}, [router]);
    const { page } = mounted;
    return {
        ...mounted,
        address: () => router.currentRoute.value.fullPath,
        settings: () => page.findAll("[role=checkbox]").map(chip => chip.attributes("aria-checked")),
        field: () => page.get<HTMLInputElement>("input").element.value,
        chip: (title: string) => page.findAll("[role=checkbox]").find(chip => chip.text() === title)!,
        search: async () => {
            await page.get("form").trigger("submit");
            await flushPromises();
        }
    };
};

describe("SinglePeptideSearchBar", () => {
    it("shows the peptide of the result and its settings, without an error for a sequence it has not checked", async () => {
        const { page, field, settings } = await mountBar({ sequence: "AB1", equateIl: true, tryptic: false });

        expect(field()).toBe("AB1");
        expect(settings()).toEqual(["true", "false"]);
        expect(page.find(".v-input--error").exists()).toBe(false);
    });

    it("has the large field and an example placeholder on the start page", async () => {
        const { page } = await mountBar({ large: true });

        expect(page.get("input").attributes("placeholder")).toBe("Peptide sequence, for example VVGLSTLPEIYEK");
        expect(page.find(".control-field--large").exists()).toBe(true);
    });

    it("goes to the result of a valid peptide, with the settings", async () => {
        const { page, address, search, chip } = await mountBar({ large: true });

        await chip("Tryptic matches only").trigger("click");
        expect(address()).toBe("/spa");

        await type(page, "Peptide sequence", " mdgteyiivk ");
        await search();
        expect(address()).toBe("/spa/MDGTEYIIVK?equate=true&tryptic=true");
    });

    it("shows why a sequence is not a peptide, and stays on the page", async () => {
        const { page, address, search } = await mountBar({ large: true });

        await type(page, "Peptide sequence", "AB1");
        await search();

        expect(address()).toBe("/spa");
        expect(page.get("[role=alert]").text()).toBe("Peptide can only consist of letters");
    });

    it("analyses the peptide that is shown again when a setting changes, not the text in the field", async () => {
        const { page, address, chip } = await mountBar({ sequence: "AALTER", equateIl: true, tryptic: true });

        await type(page, "Peptide sequence", "MDGTEYIIVK");
        await chip("Equate I and L").trigger("click");
        await flushPromises();

        expect(address()).toBe("/spa/AALTER?equate=false&tryptic=true");
    });

    it("shows the peptide and the settings of another result", async () => {
        const { props, field, settings } = await mountBar({ sequence: "AALTER", equateIl: true });

        Object.assign(props, { sequence: "MDGTEYIIVK", equateIl: false, tryptic: true });
        await flushPromises();

        expect(field()).toBe("MDGTEYIIVK");
        expect(settings()).toEqual(["false", "true"]);
    });

    it("starts no search while a peptide is analysed", async () => {
        const { page, address, search, props } = await mountBar({ sequence: "AALTER", analysing: true });

        await type(page, "Peptide sequence", "MDGTEYIIVK");
        await search();
        expect(address()).toBe("/spa");

        props.analysing = false;
        await flushPromises();
        await search();
        expect(address()).toBe("/spa/MDGTEYIIVK?equate=true");
    });

    it("shows the progress and disables the search and the settings when an analysis takes longer", async () => {
        const { page, props } = await mountBar({ sequence: "AALTER", analysing: true });
        const state = () => ({
            progress: page.find(".spa-search__progress").exists(),
            search: page.get("button[type=submit]").attributes("aria-disabled") === "true",
            settings: page.findAll("[role=checkbox][aria-disabled=true]").length
        });
        expect(state()).toEqual({ progress: false, search: false, settings: 0 });

        props.loading = true;
        await flushPromises();
        expect(state()).toEqual({ progress: true, search: true, settings: 2 });
        // The next peptide can be typed already
        expect(page.get("input").attributes("disabled")).toBeUndefined();
    });

    it("keeps the settings and their focus while the progress shows", async () => {
        const { address, settings, chip } = await mountBar({ sequence: "AALTER", equateIl: true, analysing: true, loading: true });
        const setting = chip("Tryptic matches only");
        // An element without it loses the focus in a browser, but not in this test environment
        expect(setting.attributes("tabindex")).toBe("0");
        (setting.element as HTMLElement).focus();

        await setting.trigger("click");
        await flushPromises();

        expect(settings()).toEqual(["true", "false"]);
        expect(address()).toBe("/spa");
        expect(focused()).toBe("Tryptic matches only");
    });
});
