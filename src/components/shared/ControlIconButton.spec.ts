// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mountComponent from "../../../tests/unit/mountComponent";
import ControlIconButton from "./ControlIconButton.vue";

const mountButton = (props: Record<string, unknown> = {}) =>
    mountComponent(ControlIconButton, { icon: "mdi-restore", label: "Reset the view", ...props });

/** The tooltip after the pointer is on the button for a second. */
const tooltip = async ({ page }: Awaited<ReturnType<typeof mountButton>>) => {
    await page.get("button").trigger("mouseenter");
    await vi.advanceTimersByTimeAsync(1000);
    return page.get(".v-tooltip .v-overlay__content");
};

describe("ControlIconButton", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it("is a button named after its label, with its icon hidden from screen readers", async () => {
        const { page } = await mountButton();

        expect(page.get("button").attributes("aria-label")).toBe("Reset the view");
        expect(page.get("button .mdi-restore").attributes("aria-hidden")).toBe("true");
    });

    it("passes a click handler and other attributes to the button", async () => {
        const onClick = vi.fn();
        const { page, props } = await mountButton({ onClick });

        await page.get("button").trigger("click");
        expect(onClick).toHaveBeenCalledOnce();

        props.disabled = true;
        await vi.advanceTimersByTimeAsync(0);
        expect(page.get("button").attributes()).toHaveProperty("disabled");
    });

    it("shows its label as tooltip under the pointer", async () => {
        const shown = await tooltip(await mountButton());

        expect(shown.isVisible()).toBe(true);
        expect(shown.text()).toBe("Reset the view");
    });
});
