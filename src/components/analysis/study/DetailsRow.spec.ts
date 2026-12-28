// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";
import mountComponent from "../../../../tests/unit/mountComponent";
import DetailsRow from "./DetailsRow.vue";

/** The row in a table, which the browser needs for it. */
const Table = (props: { open: boolean, "onUpdate:open": (open: boolean) => void }) => h("table", h(
    DetailsRow, { name: "Bacteroidaceae", columns: 2, ...props },
    { default: () => [h("th", "Bacteroidaceae"), h("td", "10%")], details: () => h("p", "More about it") }
));
Table.props = ["open", "onUpdate:open"];
const mount = async () => {
    const { page, props } = await mountComponent(Table, { open: false, "onUpdate:open": (open: boolean) => props.open = open });
    return { page, props, arrow: page.get("button") };
};

describe("DetailsRow", () => {
    afterEach(() => void vi.restoreAllMocks());

    it("opens the details below the row, with the arrow", async () => {
        const { page, arrow } = await mount();
        expect(arrow.attributes("aria-label")).toBe("Details of Bacteroidaceae");
        expect(arrow.attributes("aria-expanded")).toBe("false");
        expect(page.findAll("tr")).toHaveLength(1);

        await arrow.trigger("click");
        expect(arrow.attributes("aria-expanded")).toBe("true");
        // The row and its details have one background
        expect(page.get("tbody").classes()).toContain("study-table__open");
        // As wide as the row itself
        expect(page.get("tr + tr td").attributes("colspan")).toBe(String(page.findAll("tr:first-child > *").length));
        expect(page.get("tr + tr").text()).toBe("More about it");

        await arrow.trigger("click");
        expect(page.findAll("tr")).toHaveLength(1);
        expect(page.get("tbody").classes()).toEqual([]);
    });

    it("does the same with a click anywhere on the row, but not on the details", async () => {
        const { page, props } = await mount();

        await page.get("tr td").trigger("click");
        expect(props.open).toBe(true);
        await page.get("tr + tr p").trigger("click");
        expect(props.open).toBe(true);
        await page.get("tr th").trigger("click");
        expect(props.open).toBe(false);
    });

    it("stays as it is when the user selects text in the row", async () => {
        const { page, props } = await mount();
        vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "10%" } as Selection);

        await page.get("tr td").trigger("click");
        expect(props.open).toBe(false);
    });
});
