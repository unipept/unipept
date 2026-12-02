import { type Component, createSSRApp, h, type Plugin, type Slots } from "vue";
import { renderToString } from "vue/server-renderer";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";
import { unipeptIcons } from "@/plugins/unipept-icons";

/**
 * The HTML of a component with the given props and slots, rendered on the server inside a Vuetify app with the icons of
 * the app, as the docs layout tests do. Content that Vuetify shows only after an interaction, such as an open menu, is
 * not in it. Other plugins, such as a router or Pinia, can be given.
 */
export default async function renderComponent(
    component: Component,
    props: Record<string, unknown> = {},
    slots: Record<string, (props: any) => unknown> = {},
    plugins: Plugin[] = []
): Promise<string> {
    const app = createSSRApp({ render: () => h(components.VApp, () => h(component, props, slots as Slots)) });
    app.use(createVuetify({
        components,
        directives,
        ssr: true,
        icons: { defaultSet: "mdi", sets: { unipept: unipeptIcons } }
    }));
    plugins.forEach(plugin => app.use(plugin));
    return renderToString(app);
}
