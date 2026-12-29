// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import mountComponent from "../../../../tests/unit/mountComponent";
import ShareStrip from "./ShareStrip.vue";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

it.each([
    { samples: 6, isDense: false }, { samples: 7, isDense: true }
])("joins the marks of a group when many cover each other: $samples samples in each group", async ({ samples, isDense }) => {
    const shares = Array<number>(samples).fill(0.1);
    const { page } = await mountComponent(ShareStrip, { first: shares, second: shares });

    const marks = page.findAll("circle").map(mark => mark.classes()[0]);
    const all = (mark: string) => Array<string>(samples).fill(`share-strip__${mark}`);
    // The insides are on top of all rings
    expect(marks).toEqual([...all("ring"), ...isDense ? all("inside") : [], ...all("disc")]);
});
