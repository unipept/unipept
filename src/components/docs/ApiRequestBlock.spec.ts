// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { nextTick } from "vue";
import mountComponent, { type Page } from "../../../tests/unit/mountComponent";
import ApiRequestBlock from "./ApiRequestBlock.vue";

const curl = { label: "curl", code: "curl -X POST" };
const get = { label: "GET", code: "https://api.unipept.ugent.be" };

/** The label of the chosen tab, and the code under the tabs. */
const shown = (page: Page) => [page.get("[role=tab][aria-selected=true]").text(), page.get("code").text()];

async function mountOnSecondTab() {
    const mounted = await mountComponent(ApiRequestBlock, { requests: [curl, get] });
    await mounted.page.findAll("[role=tab]")[1].trigger("click");
    return mounted;
}

describe("ApiRequestBlock", () => {
    it("shows the request of the tab that is chosen, also when the requests change", async () => {
        const { page, props } = await mountOnSecondTab();
        expect(shown(page)).toEqual(["GET", get.code]);

        props.requests = [curl, { ...get, code: "https://api.unipept.ugent.be/mpa" }];
        await nextTick();
        expect(shown(page)).toEqual(["GET", "https://api.unipept.ugent.be/mpa"]);
    });

    it("goes to the first tab when the chosen one is no longer there", async () => {
        const { page, props } = await mountOnSecondTab();

        props.requests = [curl];
        await nextTick();
        expect(shown(page)).toEqual(["curl", curl.code]);
    });
});
