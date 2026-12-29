import { afterEach, vi } from "vitest";
import { type Component, h, nextTick, type Plugin, reactive, type Slots } from "vue";
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { VApp } from "vuetify/components";
import vuetify from "@/plugins/vuetify";

enableAutoUnmount(afterEach);

// Vuetify places its menus with it, and happy-dom does not have it.
vi.stubGlobal("visualViewport", Object.assign(new EventTarget(), { offsetLeft: 0, offsetTop: 0, width: 1024, height: 768, scale: 1 }));

/**
 * Mounts a component on a page inside the Vuetify app of the site, for a spec that clicks and types. Such a spec starts
 * with `@vitest-environment happy-dom`, which has a document but no layout: every size is 0.
 *
 * The result has the props, which a test can read and change; a change of the model by the component is in them. The
 * page has the whole document, also what is outside the component, such as an open menu. Each test starts with an empty
 * page; `unmount` empties it earlier.
 */
export default async function mountComponent(
    component: Component,
    initialProps: Record<string, unknown> = {},
    slots: Record<string, (props: any) => unknown> = {},
    plugins: Plugin[] = []
) {
    const props: Record<string, any> = reactive({ ...initialProps });
    if ("modelValue" in props) {
        props["onUpdate:modelValue"] = (value: unknown) => props.modelValue = value;
    }
    const app = mount(
        { render: () => h(VApp, () => h(component, props, slots as Slots)) },
        { attachTo: document.body, global: { plugins: [vuetify, ...plugins] } }
    );
    await nextTick();
    return { props, wrapper: app.getComponent(component as any), page: new DOMWrapper(document.body), unmount: () => app.unmount() };
}

/** The page, or an element of it. */
export type Page = Omit<DOMWrapper<Element>, "exists">;

/** The accessible names of the elements with a selector: the label, or else the text. */
export const names = (page: Page, selector: string) => page.findAll(selector).map(element => element.attributes("aria-label") ?? element.text());

/** The accessible name of the element with the focus. */
export const focused = () => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim();

/** The segments of a ControlSegments, each with its text and whether it is the chosen one. */
export const segments = (page: Page) => page.findAll("button[aria-pressed]")
    .map(button => [button.text().replace(/\s+/g, " "), button.attributes("aria-pressed") === "true"]);

/** Clicks on the segment that starts with the given text. */
export async function choose(page: Pick<Page, "findAll">, title: string) {
    await page.findAll("button[aria-pressed]").find(button => button.text().startsWith(title))!.trigger("click");
    await flushPromises();
}

/** Opens or closes details, with the arrow that has this name. */
export async function toggleDetails(page: Page, name: string) {
    await page.get(`button[aria-expanded][aria-label="Details of ${name}"]`).trigger("click");
    await flushPromises();
}

/** The names of the rows and columns of the tables that have their details open. */
export const openedDetails = (page: Page) => page.findAll("table button[aria-expanded=true]")
    .map(button => button.attributes("aria-label")!.replace("Details of ", ""));

/** Types in the field with the given label. */
export async function type(page: Page, label: string, text: string) {
    await page.get(`input[aria-label="${label}"]`).setValue(text);
    await flushPromises();
}

/** Opens the menu of a button and clicks on the choice that starts with the given text. */
export async function chooseIn(page: Page, button: string, choice: string) {
    await page.get(`button[aria-label^="${button}"]`).trigger("click");
    await flushPromises();
    await page.findAll(".v-overlay--active [role=menuitem], .v-overlay--active [role=option]")
        .find(item => (item.attributes("aria-label") ?? item.text()).startsWith(choice))!.trigger("click");
    await flushPromises();
    // Vuetify does not open a menu again within 50 ms after it closed
    await new Promise(resolve => setTimeout(resolve, 60));
}

/** The names of the rows that a list shows. */
export const rowNames = (page: Page) => page.findAll(".ui-row strong").map(name => name.text());

/** The main results at the top of a page, for example "Species: 4". */
export const facts = (page: Page) => page.findAll(".study-facts > div").map(fact =>
    `${fact.get("dt").text()}: ${fact.findAll("dd > :not(.change-mark)").map(part => part.text()).join(" ")}`);
