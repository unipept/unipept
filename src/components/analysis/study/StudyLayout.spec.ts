// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, reactive } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import ReportCard from "@/components/shared/ReportCard.vue";
import mountComponent from "../../../../tests/unit/mountComponent";
import StudyLayout from "./StudyLayout.vue";

/** A page with cards, given as the id and the title of each. */
const openPage = async (cards: Record<string, string>) => {
    const shown = reactive(cards);
    const Page = defineComponent(() => () => h(StudyLayout, () => [
        h("h1", "The question"),
        ...Object.entries(shown).map(([id, title]) => h(ReportCard, { key: id, id, title }, () => h("h3", "Details")))
    ]));
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: Page }] });
    const { page } = await mountComponent(Page, {}, {}, [router]);
    return {
        page, shown,
        links: () => page.findAll("aside a").map(link => [link.text(), link.attributes("href")]),
        hasMenu: () => page.find(".ui-layout__bar").exists()
    };
};

describe("StudyLayout", () => {
    it("lists the cards of the page, also when they come and go", async () => {
        const { shown, links, hasMenu } = await openPage({ microbes: "Microbes", animals: "Animals" });
        expect(links()).toEqual([["Microbes", "/#microbes"], ["Animals", "/#animals"]]);
        expect(hasMenu()).toBe(true);

        shown.sure = "How sure is this?";
        await vi.waitFor(() => expect(links()).toHaveLength(3));
        delete shown.microbes;
        await vi.waitFor(() => expect(links()).toEqual([["Animals", "/#animals"], ["How sure is this?", "/#sure"]]));
        shown.animals = "Animals and plants";
        await vi.waitFor(() => expect(links()[0]).toEqual(["Animals and plants", "/#animals"]));
    });

    it("has no list for one card", async () => {
        const { page, links, hasMenu } = await openPage({ microbes: "Microbes" });
        expect(page.find("aside").exists()).toBe(false);
        expect(links()).toEqual([]);
        expect(hasMenu()).toBe(false);
    });
});
