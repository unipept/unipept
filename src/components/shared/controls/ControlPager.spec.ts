// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { flushPromises } from "@vue/test-utils";
import mountComponent, { focused } from "../../../../tests/unit/mountComponent";
import ControlPager from "./ControlPager.vue";

const mountPager = async (page: number, total = 12) => {
    const mounted = await mountComponent(ControlPager, { modelValue: page, total, size: 5 });
    const [previous, next] = mounted.page.findAll<HTMLButtonElement>("button");
    return { ...mounted, previous, next, range: () => mounted.page.get(".control-pager__range").text() };
};

describe("ControlPager", () => {
    it("shows the range of the first page and only a next page", async () => {
        const { range, previous, next } = await mountPager(1);

        expect(range()).toBe("1–5 of 12");
        expect(previous.attributes()).toHaveProperty("disabled");
        expect(next.attributes()).not.toHaveProperty("disabled");
    });

    it("ends the range of the last page at the number of rows, with only a previous page", async () => {
        const { range, previous, next } = await mountPager(3);

        expect(range()).toBe("11–12 of 12");
        expect(previous.attributes()).not.toHaveProperty("disabled");
        expect(next.attributes()).toHaveProperty("disabled");
    });

    it("can name what the rows are, also in its buttons", async () => {
        const { page } = await mountComponent(ControlPager, { modelValue: 1, total: 12, size: 5, rows: "species" });

        expect(page.get(".control-pager__range").text()).toBe("1–5 of 12 species");
        expect(page.findAll("button").map(button => button.attributes("aria-label"))).toEqual(["Previous species", "Next species"]);
    });

    it("formats large numbers", async () => {
        expect((await mountPager(2, 10000)).range()).toMatch(/^6–10 of 10\s000$/);
    });

    it("goes to the next and the previous page", async () => {
        const { range, previous, next, props } = await mountPager(1);

        await next.trigger("click");
        expect(props.modelValue).toBe(2);
        expect(range()).toBe("6–10 of 12");

        await previous.trigger("click");
        expect(range()).toBe("1–5 of 12");
    });

    it("keeps the focus on the button that is pressed while there are more pages", async () => {
        const { next } = await mountPager(1);

        next.element.focus();
        await next.trigger("click");
        await flushPromises();

        expect(focused()).toBe("Next page");
    });

    it("gives the focus to the other button when a button becomes disabled", async () => {
        const { previous, next } = await mountPager(2);

        next.element.focus();
        await next.trigger("click");
        await flushPromises();
        expect(focused()).toBe("Previous page");

        await previous.trigger("click");
        await flushPromises();
        expect(focused()).toBe("Previous page");

        await previous.trigger("click");
        await flushPromises();
        expect(focused()).toBe("Next page");
    });
});
