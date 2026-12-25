import { type Component, createSSRApp, h, type Plugin, type Slots } from "vue";
import { renderToString } from "vue/server-renderer";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { VApp } from "vuetify/components";
import vuetify from "@/plugins/vuetify";

/**
 * The HTML of a component with the given props and slots, rendered on the server inside the Vuetify app of the site.
 * Other plugins, such as a router, can be given. For a component that a test clicks or types in, see mountComponent.
 */
export default async function renderComponent(
    component: Component,
    props: Record<string, unknown> = {},
    slots: Record<string, (props: any) => unknown> = {},
    plugins: Plugin[] = []
): Promise<string> {
    const app = createSSRApp({ render: () => h(VApp, () => h(component, props, slots as Slots)) });
    [vuetify, ...plugins].forEach(plugin => app.use(plugin));
    return renderToString(app);
}

/** A router on the given path, with the route of a peptide by its name, for a component that links to other pages. */
export async function routerAt(path: string): Promise<Router> {
    const component = { render: () => null };
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: "/spa/:sequence", name: "spaResult", component }, { path: "/:path(.*)*", component }]
    });
    await router.push(path);
    await router.isReady();
    return router;
}
