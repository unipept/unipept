// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import mountComponent from "../../../../tests/unit/mountComponent";
import ShareStrip from "./ShareStrip.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

it.each([
    { samples: 6, isDense: false }, { samples: 7, isDense: true }
])("has see-through marks when many cover each other: $samples samples in each group", async ({ samples, isDense }) => {
    const shares = Array<number>(samples).fill(0.1);
    const { page } = await mountComponent(ShareStrip, { first: shares, second: shares });

    expect(page.findAll("circle")).toHaveLength(2 * samples);
    expect(page.get("svg").classes("share-strip--dense")).toBe(isDense);
});
