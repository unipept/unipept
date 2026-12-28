// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import mountComponent from "../../../../tests/unit/mountComponent";
import ShareList from "./ShareList.vue";

const items = (count: number) => Array.from({ length: count }, (_, id) => ({ id, name: `Item ${id}`, averages: [0.1, 0.2] }));

describe("ShareList", () => {
    it("shows the first five, and tells how many there are after them", async () => {
        const { page, props } = await mountComponent(ShareList, { items: items(7), rest: "smaller ones" });

        expect(page.findAll("li").map(item => item.text())).toEqual([0, 1, 2, 3, 4].map(id => `Item ${id} 10% → 20%`));
        expect(page.get("p").text()).toBe("and 2 smaller ones");

        props.items = items(5);
        await Promise.resolve();
        expect(page.find("p").exists()).toBe(false);
    });

    it("marks the clear changes only, and writes a species in italics", async () => {
        const { page } = await mountComponent(ShareList, { rest: "", items: [
            { id: 1, name: "A", isSpecies: true, averages: [0.1, 0.2], change: { change: 1, isClear: true } },
            { id: 2, name: "B", averages: [0.1, 0.2], change: { change: 1, isClear: false } }
        ] });

        expect(page.findAll(".change-mark")).toHaveLength(1);
        expect(page.findAll("em").map(item => item.text())).toEqual(["A"]);
    });
});
