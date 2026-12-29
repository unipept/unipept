// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { h } from "vue";
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router";
import { flushPromises } from "@vue/test-utils";
import { VLayout } from "vuetify/components";
import mountComponent, { focused, names } from "../../../tests/unit/mountComponent";
import { routes } from "@/router/routes";
import ProjectDrawer from "./ProjectDrawer.vue";

/** The addresses of the site, with empty pages. */
const emptyPages = routes.filter(({ path }) => path === "/mpa/result").map(route => ({
    ...route, component: {}, children: route.children!.map(page => ({ ...page, component: {} }))
}) as RouteRecordRaw);

const openDrawer = async (path: string, width: number) => {
    (window as any).happyDOM.setViewport({ width });
    const router = createRouter({ history: createMemoryHistory(), routes: emptyPages });
    router.push(path);
    await router.isReady();
    const { page } = await mountComponent({ render: () => h(VLayout, () => h(ProjectDrawer)) }, {}, {}, [router]);
    return { page, router, isSmall: () => page.get("nav").classes("v-navigation-drawer--rail") };
};

it("is small on the pages of samples, with a link to every page", async () => {
    const { page, isSmall } = await openDrawer("/mpa/result/single", 1440);

    expect(isSmall()).toBe(true);
    expect(page.findAll("a").map(link => link.attributes("href"))).toEqual([
        "/mpa/result/home", "/mpa/result/single", "/mpa/result/compare", "/mpa/result/study",
        "/mpa/result/export", "/mpa/result/database"
    ]);
    expect(names(page, ".v-list-item--active")).toEqual(["Single analysis"]);
});

it("is wide on the pages that compare groups, until the user makes it small", async () => {
    const { page, isSmall } = await openDrawer("/mpa/result/study", 1440);
    expect(isSmall()).toBe(false);
    expect(names(page, ".v-list-item--active")).toEqual(["Choose what to compare"]);
    // From what is there, to what changed and by whom, to all samples together and a question of the user
    expect(names(page, "a[href*='/study']")).toEqual([
        "Choose what to compare", "Overview", "Who is there?", "What changed?", "Why did it change?",
        "Who does what?", "Which steps change?", "How alike are the samples?", "Your own question"
    ]);

    await page.get("[role=button][aria-label='Make this bar small']").trigger("click");
    expect(isSmall()).toBe(true);
    await page.get("[role=button][aria-label='Make this bar wide']").trigger("click");
    expect(isSmall()).toBe(false);
});

it("keeps the focus on the link that opens these pages", async () => {
    const { page, router } = await openDrawer("/mpa/result/single", 1440);
    const link = page.get<HTMLElement>("a[href='/mpa/result/study']");
    link.element.focus();

    await router.push("/mpa/result/study");
    await flushPromises();

    expect(focused()).toBe("Choose what to compare");
});

it("stays small on a narrow screen", async () => {
    const { page, isSmall } = await openDrawer("/mpa/result/study", 800);

    expect(isSmall()).toBe(true);
    expect(page.find("[aria-label^='Make this bar']").exists()).toBe(false);
});
