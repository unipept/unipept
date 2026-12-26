// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { chooseIn, names } from "../../../tests/unit/mountComponent";
import type { ApiReferenceData } from "@/logic/docs/ApiReference";
import ApiRequestPanel from "./ApiRequestPanel.vue";

const apiResponse = vi.hoisted(() => vi.fn());

vi.mock("@/logic/docs/ApiRequests", async original => ({ ...await original<object>(), apiResponse }));

const api: ApiReferenceData = {
    endpoint: "taxonomy",
    parameters: [
        { name: "input[]", type: "string", summary: "" },
        { name: "extra", type: "boolean", default: false, summary: "" },
        { name: "descendants_ranks", type: "string", values: ["species", "genus"], summary: "" },
        { name: "cutoff", type: "number", summary: "" },
        { name: "limit", type: "number", default: 10, summary: "" }
    ],
    response: { summary: "", fields: [] },
    examples: [
        { title: "One taxon", params: { input: ["817"], extra: true, descendants_ranks: "genus" } },
        { title: "Two taxa", params: { input: ["817", "2"] } },
        { title: "Counts", description: "<p>How often each taxon occurs</p>", params: {}, json: { counts: { 817: 3 } } }
    ]
};

const mountPanel = async () => {
    const { page } = await mountComponent(ApiRequestPanel, { api });
    await flushPromises();
    return page;
};

/** The parameters of each request that was sent. */
const sent = () => apiResponse.mock.calls.map(([, , params]) => params);

describe("ApiRequestPanel", () => {
    beforeEach(() => {
        apiResponse.mockReset().mockResolvedValue([{ taxon_id: 817 }]);
    });

    it("sends the first example, and each other one the first time that it is chosen", async () => {
        const [one, two] = api.examples.map(example => example.params);
        const page = await mountPanel();
        expect(sent()).toEqual([one]);
        expect(page.text()).toContain("taxon_id");

        await chooseIn(page, "Request", "Two taxa");
        expect(sent()).toEqual([one, two]);

        await chooseIn(page, "Request", "One taxon");
        expect(sent()).toHaveLength(2);

        await page.get(".api-panel__try").trigger("click");
        expect(sent()).toEqual([one, two, one]);
    });

    it("keeps the last answer until the next one is there", async () => {
        const page = await mountPanel();
        let answer = (_: unknown) => {};
        apiResponse.mockReturnValue(new Promise(resolve => answer = resolve));

        await chooseIn(page, "Request", "Two taxa");
        expect(page.get(".api-response").text()).toMatch(/Loading.*taxon_id/s);

        answer([{ taxon_name: "Bacteria" }]);
        await flushPromises();
        expect(page.get(".api-response").text()).toMatch(/live from the API.*taxon_name/s);
    });

    it("shows the description of an example, and only a POST request for one with a JSON body", async () => {
        const page = await mountPanel();
        expect(names(page, "[role=tab]")).toEqual(["POST", "GET"]);

        await chooseIn(page, "Request", "Counts");

        expect(page.text()).toContain("How often each taxon occurs");
        expect(names(page, "[role=tab]")).toEqual(["POST"]);
        expect(apiResponse.mock.lastCall![3]).toEqual({ counts: { 817: 3 } });
    });

    it("starts the own input from the example and the defaults, and sends what is typed", async () => {
        const page = await mountPanel();
        await chooseIn(page, "Request", "Your own input");
        expect(sent()).toHaveLength(1);
        await page.get(".api-panel__try").trigger("click");
        expect(sent()[1]).toEqual({ input: ["817"], extra: true, descendants_ranks: ["genus"], limit: "10" });

        await page.get("textarea").setValue("816\n\n 817 ");
        await page.get("input[type=checkbox]").setValue(false);
        const cutoff = page.findAll(".control-field").find(field => field.text().includes("cutoff"))!;
        await cutoff.get("input").setValue("5");
        await flushPromises();
        expect(page.get("pre").text()).toContain("cutoff=5");

        await page.get(".api-panel__try").trigger("click");
        expect(sent()[2]).toEqual({ input: ["816", "817"], extra: false, descendants_ranks: ["genus"], cutoff: "5", limit: "10" });
    });

    it("shows why a request failed", async () => {
        apiResponse.mockRejectedValue(new Error("no connection"));

        const page = await mountPanel();

        expect(page.text()).toContain("no connection");
    });
});
