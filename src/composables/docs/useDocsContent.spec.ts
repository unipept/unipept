// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import mountComponent from "../../../tests/unit/mountComponent";
import { routerAt } from "../../../tests/unit/renderComponent";
import useDocsContent from "./useDocsContent";

const content = `
    <a href="/apidocs">API</a>
    <div class="language-bash"><button class="copy">Copy</button><pre>unipept pept2lca</pre></div>
`;

const Content = defineComponent(() => {
    const root = ref<HTMLElement>();
    useDocsContent(root);
    return () => h("div", { ref: root, innerHTML: content });
});

async function mountContent() {
    const router = await routerAt("/");
    const { page } = await mountComponent(Content, {}, {}, [router]);
    return { page, router };
}

describe("useDocsContent", () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("opens a link through the router, and leaves a click with a modifier key to the browser", async () => {
        const { page, router } = await mountContent();
        /** Clicks on the link, and returns whether the browser follows it. */
        const click = (keys: MouseEventInit = {}) =>
            page.get("a").element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...keys }));

        for (const key of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
            expect(click({ [key]: true })).toBe(true);
        }
        await flushPromises();
        expect(router.currentRoute.value.path).toBe("/");

        expect(click()).toBe(false);
        await flushPromises();
        expect(router.currentRoute.value.path).toBe("/apidocs");
    });

    it("says for 2 seconds that the code is copied", async () => {
        const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        const { page } = await mountContent();
        vi.useFakeTimers();
        const button = page.get("button");

        await button.trigger("click");
        await flushPromises();
        expect(writeText).toHaveBeenCalledWith("unipept pept2lca");
        vi.advanceTimersByTime(1999);
        expect(button.text()).toBe("Copied");
        expect(button.classes()).toContain("copied");

        vi.advanceTimersByTime(1);
        expect(button.text()).toBe("Copy");
        expect(button.classes()).not.toContain("copied");
    });
});
