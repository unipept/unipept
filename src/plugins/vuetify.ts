/**
 * plugins/vuetify.ts
 *
 * Framework documentation: https://vuetifyjs.com`
 */

// Styles
import "@mdi/font/css/materialdesignicons.css";
import "@/styles/base.css";
import "@/styles/main.scss";
import "@/styles/unipept-icons.css";
import "@/styles/docs-tokens.css";
import "@/styles/docs-controls.css";

// Composables
import {createVuetify} from "vuetify"
import * as components from 'vuetify/components'

// Icons
import { unipeptIconsAliases, unipeptIcons } from './unipept-icons'
import {VCard} from "vuetify/components/VCard";

// https://vuetifyjs.com/en/introduction/why-vuetify/#feature-guides
export default createVuetify({
    theme: {
        defaultTheme: 'light',
        variations: {
            colors: ['primary'],
            lighten: 5,
            darken: 5
        },
        themes: {
            light: {
                colors: {
                    primary: "#2196F3",
                    secondary: "#FFC107",
                    mainBody: "#F9FAFC"
                },
            },
            dark: {
                colors: {
                    primary: "#2196F3",
                    secondary: "#FFC107",
                    mainBody: "#F9FAFC"
                },
            },
        },
    },
    aliases: {
        VUnipeptCard: VCard
    },
    defaults: {
        VTooltip: {
            openDelay: 500,
            location: "bottom"
        },
        VDialog: {
            maxWidth: 1000
        },
        VUnipeptCard: {
            style: {
                borderRadius: '12px',
                padding: '0px',
                textAlign: 'left',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
                background: 'white',
                display: 'flex',
                flexDirection: 'column'
            }
        },
        VStepperVerticalItem: {
            bgColor: 'mainBody'
        }
    },
    icons: {
        defaultSet: 'mdi',
        sets: {
            unipept: unipeptIcons
        },
        // @ts-expect-error (custom icons are not in the type provided by Vuetify)
        unipeptIconsAliases
    },
    components: {
        ...components
    }
})
