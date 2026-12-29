// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { h, ref } from "vue";
import mountComponent from "../../../tests/unit/mountComponent";
import ReportCard from "./ReportCard.vue";

/** The controls of a card, with the widths that they need: segments or a select, a filter and a button. */
const controls = (first: "control-segments-box" | "control-select-box", width: number) =>
    ({ compact }: { compact: boolean }) => [
        h("div", { key: "first", class: first, "data-width": width }, compact ? "compact" : "wide"),
        h("div", { key: "filter", class: "control-filter", "data-width": 220, "data-min-width": 120 }),
        h("button", { key: "download", "data-width": 36 }, "Download")
    ];

describe("ReportCard", () => {
    it("is a card with a heading of the given level, its result, its controls, its content and its footer", async () => {
        const { wrapper } = await mountComponent(
            ReportCard,
            { id: "go-terms", title: "GO terms", level: 3, result: "3 proteins · 5 terms" },
            { actions: () => h("button", { key: "filter" }, "Filter"), default: () => h("p", "Rows"), footer: () => "A hint" }
        );

        expect(wrapper.get("h3#go-terms").text()).toBe("GO terms");
        expect(wrapper.get(".report-card__result").text()).toBe("3 proteins · 5 terms");
        expect(wrapper.get(".report-card__actions button").text()).toBe("Filter");
        expect(wrapper.get("p").text()).toBe("Rows");
        expect(wrapper.get(".report-card__footer").text()).toBe("A hint");
    });

    it("is a card of level 2 without a result, controls or footer when they are not given", async () => {
        const { wrapper } = await mountComponent(ReportCard, { id: "proteins", title: "Matched proteins" }, { default: () => h("p", "List") });

        expect(wrapper.get("h2#proteins").text()).toBe("Matched proteins");
        expect(wrapper.find(".report-card__result").exists()).toBe(false);
        expect(wrapper.find(".report-card__actions").exists()).toBe(false);
        expect(wrapper.find(".report-card__footer").exists()).toBe(false);
    });

    it("replaces its content when the view changes, and keeps it when something else changes", async () => {
        const { props, wrapper } = await mountComponent(ReportCard, { id: "x", title: "X", view: "table" }, { default: () => h("p", "Rows") });
        const content = wrapper.get("p").element;

        props.result = "3 proteins";
        await flushPromises();
        expect(wrapper.get("p").element).toBe(content);

        props.view = "tree";
        await flushPromises();
        expect(wrapper.get("p").element).not.toBe(content);
    });

    describe("chooses the layout of its controls from the width of the header", () => {
        let width: number;

        beforeEach(() => {
            // The specs do not load the styles of a component, and the layout reads this one
            document.head.innerHTML = "<style>.report-card__head { padding: 12px 16px; }</style>";
            vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
        });
        afterEach(() => {
            document.head.innerHTML = "";
            vi.restoreAllMocks();
        });

        const layout = async (headWidth: number, first: Parameters<typeof controls>[0], firstWidth = 300, level = 2) => {
            width = headWidth + 2 * 16;
            const { wrapper } = await mountComponent(ReportCard, { id: "x", title: "X", level }, { actions: controls(first, firstWidth) });
            await flushPromises();
            return {
                stacked: wrapper.find(".report-card__actions--stacked").exists(),
                lead: wrapper.find(".report-card__actions--lead").exists(),
                split: wrapper.find(".report-card__actions--split").exists(),
                first: wrapper.get(`.${first}`).text()
            };
        };

        // The controls need 300 + 220 + 36 px and two gaps of 12 px, with 16 px beside the title of 240 px
        it("puts them beside the title when they fit", async () => {
            expect(await layout(836, "control-segments-box")).toEqual({ stacked: false, lead: false, split: false, first: "wide" });
        });

        it("puts them on a row of their own when they do not fit", async () => {
            expect(await layout(835, "control-segments-box")).toEqual({ stacked: true, lead: false, split: false, first: "wide" });
        });

        it("needs less room beside the smaller title of level 3", async () => {
            expect(await layout(776, "control-segments-box", 300, 3)).toMatchObject({ stacked: false });
            expect(await layout(775, "control-segments-box", 300, 3)).toMatchObject({ stacked: true });
        });

        // In a row of their own the filter needs 120 px: 300 + 120 + 36 px and two gaps
        it("asks segments that do not fit on that row to be compact, on a row of its own", async () => {
            expect(await layout(480, "control-segments-box")).toEqual({ stacked: true, lead: false, split: false, first: "wide" });
            expect(await layout(479, "control-segments-box")).toEqual({ stacked: true, lead: true, split: false, first: "compact" });
        });

        it("chooses again when another view has other controls", async () => {
            width = 836 + 2 * 16;
            const needed = ref(300);
            const { wrapper, props } = await mountComponent(ReportCard, { id: "x", title: "X", view: "table" }, {
                actions: (slot: { compact: boolean }) => controls("control-segments-box", needed.value)(slot)
            });
            await flushPromises();
            expect(wrapper.find(".report-card__actions--stacked").exists()).toBe(false);

            needed.value = 301;
            props.view = "tree";
            await flushPromises();

            expect(wrapper.find(".report-card__actions--stacked").exists()).toBe(true);
        });

        // Beside a select of at least 200 px
        it("makes a select narrower to keep all controls on one row", async () => {
            expect(await layout(479, "control-select-box")).toEqual({ stacked: true, lead: false, split: false, first: "wide" });
            expect(await layout(380, "control-select-box")).toEqual({ stacked: true, lead: false, split: false, first: "wide" });
        });

        it("keeps a select with the icon buttons on one row when the others do not fit there", async () => {
            expect(await layout(379, "control-select-box")).toEqual({ stacked: true, lead: false, split: true, first: "wide" });
            // A select that is smaller by itself does not need 200 px
            expect(await layout(300, "control-select-box", 120)).toMatchObject({ split: false });
            expect(await layout(299, "control-select-box", 120)).toMatchObject({ split: true });
        });
    });
});
