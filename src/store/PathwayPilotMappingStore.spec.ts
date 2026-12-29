import { afterEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import usePathwayPilotMappingStore from "./PathwayPilotMappingStore";

describe("PathwayPilotMappingStore", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("fetches the steps of a pathway once, and again after it failed", async () => {
        setActivePinia(createPinia());
        const fetch = vi.fn(async (_url: string) => ({ ok: true, json: async () => ({ nodes: [], steps: [] }) }));
        fetch.mockRejectedValueOnce(new Error("No network"));
        vi.stubGlobal("fetch", fetch);
        const { getSteps } = usePathwayPilotMappingStore();

        await expect(getSteps("map1")).rejects.toThrow("No network");
        expect(await Promise.all([getSteps("map1"), getSteps("map1")])).toEqual(Array(2).fill({ nodes: [], steps: [] }));
        await getSteps("map1");
        await getSteps("map2");
        expect(fetch.mock.calls.map(([url]) => url.split("/").slice(-3).join("/")))
            .toEqual(["pathway/map1/steps", "pathway/map1/steps", "pathway/map2/steps"]);
    });
});
