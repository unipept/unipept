// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Ref } from "vue";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import mountComponent from "../../../../tests/unit/mountComponent";
import { useSinglePeptideHeaders, useSinglePeptideLoading } from "@/composables/useSinglePeptidePage";
import SinglePeptideAnalysisPage from "./SinglePeptideAnalysisPage.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

let loading: Ref<boolean>;
/** The number of reports that the page made. */
let reports: number;

/** The report of a peptide, whose analysis ends when the test says so. */
const Result = defineComponent(() => {
    reports++;
    useSinglePeptideLoading(loading);
    useSinglePeptideHeaders(ref([{ level: 2, title: "Taxonomy", slug: "taxonomy", link: "#taxonomy", children: [] }]));
    return () => h("p", { class: "result" }, "Report");
});

const mountPage = async (path: string) => {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{
            path: "/spa",
            component: SinglePeptideAnalysisPage,
            children: [{ path: "", component: { render: () => h("p", "Start") } }, { path: ":sequence", name: "spaResult", component: Result }]
        }]
    });
    await router.push(path);
    const { page } = await mountComponent(RouterView, {}, {}, [router]);
    return {
        page,
        go: async (to: string) => {
            const gone = router.push(to);
            await vi.advanceTimersByTimeAsync(5);
            await gone;
        },
        progress: () => page.find(".spa-search__progress").exists(),
        disabledExamples: () => page.findAll(".spa-examples .v-chip--disabled").length,
        field: () => page.get<HTMLInputElement>("input").element.value
    };
};

describe("SinglePeptideAnalysisPage", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        loading = ref(true);
        reports = 0;
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("shows the progress when an analysis takes more than 250 ms, until it ends", async () => {
        const { page, progress, disabledExamples } = await mountPage("/spa/aalter");
        expect(page.get("[role=status]").text()).toBe("Analysing AALTER");
        await vi.advanceTimersByTimeAsync(240);
        expect(progress()).toBe(false);
        expect(disabledExamples()).toBe(0);

        await vi.advanceTimersByTimeAsync(20);
        expect(progress()).toBe(true);
        expect(disabledExamples()).toBe(2);

        loading.value = false;
        await vi.advanceTimersByTimeAsync(0);
        expect(progress()).toBe(false);
        expect(page.get("[role=status]").text()).toBe("");
    });

    it("shows no progress for a short analysis", async () => {
        const { progress } = await mountPage("/spa/AALTER");
        await vi.advanceTimersByTimeAsync(200);

        loading.value = false;
        await vi.advanceTimersByTimeAsync(500);

        expect(progress()).toBe(false);
    });

    it("makes a new report for another peptide and for another setting", async () => {
        const { go } = await mountPage("/spa/AALTER");
        expect(reports).toBe(1);

        for (const path of ["/spa/MDGTEYIIVK", "/spa/MDGTEYIIVK?equate=true", "/spa/MDGTEYIIVK?equate=true&tryptic=true"]) {
            await go(path);
            await vi.advanceTimersByTimeAsync(300);
        }

        expect(reports).toBe(4);
    });

    it("has the headings of the report beside it and in a menu, for a narrow screen", async () => {
        const { page } = await mountPage("/spa/AALTER");
        const links = () => page.findAll("a").filter(link => link.text() === "Taxonomy");
        expect(links()).toHaveLength(1);

        await page.findAll("button").find(button => button.text() === "On this page")!.trigger("click");
        await vi.advanceTimersByTimeAsync(300);

        expect(links()).toHaveLength(2);
    });

    it("takes away the progress and On this page with the report that is left", async () => {
        const { page, go, progress, field } = await mountPage("/spa/AALTER");
        await vi.advanceTimersByTimeAsync(300);
        expect(page.find(".docs-toc__link").exists()).toBe(true);
        expect(field()).toBe("AALTER");
        expect(page.find(".control-field--large").exists()).toBe(false);

        await go("/spa");
        await vi.advanceTimersByTimeAsync(300);

        expect(progress()).toBe(false);
        expect(page.find(".docs-toc__link").exists()).toBe(false);
        expect(field()).toBe("");
        expect(page.find(".control-field--large").exists()).toBe(true);
    });

    it("shows the settings of the address, and equates I and L on the start page", async () => {
        const { page, go } = await mountPage("/spa/AALTER?tryptic=true");
        const settings = () => page.findAll("[role=checkbox]").map(chip => chip.attributes("aria-checked"));
        expect(settings()).toEqual(["false", "true"]);

        await go("/spa");
        expect(settings()).toEqual(["true", "false"]);
    });
});
