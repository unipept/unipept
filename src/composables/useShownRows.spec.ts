import { describe, expect, it } from "vitest";
import { nextTick, ref } from "vue";
import useShownRows, { usePage } from "./useShownRows";

const listOf = (...names: string[]) => {
    const rows = ref(names);
    return { rows, ...useShownRows(() => rows.value, 2, name => [name]) };
};

describe("useShownRows", () => {
    it("searches in all rows, and shows the first ones that it finds", () => {
        const list = listOf("ant", "bee", "cat", "bat", "rat");
        expect(list.shown.value).toEqual(["ant", "bee"]);

        list.search.value = "AT";
        expect(list.found.value).toEqual(["cat", "bat", "rat"]);
        expect(list.shown.value).toEqual(["cat", "bat"]);
    });

    it("forgets the search when the list becomes too short for it", () => {
        const list = listOf("ant", "bee", "cat");
        list.search.value = "cat";
        expect(list.canSearch.value).toBe(true);

        list.rows.value = ["ant", "bee"];
        expect(list.canSearch.value).toBe(false);
        expect(list.shown.value).toEqual(["ant", "bee"]);
    });

    it("keeps the search on a short list when the whole list is long", () => {
        const { canSearch, found } = useShownRows(() => ["ant", "bee"], 2, name => [name], ref("bee"), () => 3);
        expect(canSearch.value).toBe(true);
        expect(found.value).toEqual(["bee"]);
    });

    it("goes to the next rows, and back to the first ones after a search", async () => {
        const list = listOf("ant", "bee", "cat");
        list.page.value = 2;
        expect(list.shown.value).toEqual(["cat"]);

        list.search.value = "a";
        await nextTick();
        expect(list.shown.value).toEqual(["ant", "cat"]);
    });
});

describe("usePage", () => {
    it("starts again when more or fewer rows fit on a page", async () => {
        const size = ref(1);
        const { page, shown } = usePage(ref(["ant", "bee", "cat"]), () => size.value);
        page.value = 3;
        expect(shown.value).toEqual(["cat"]);

        size.value = 2;
        await nextTick();
        expect(shown.value).toEqual(["ant", "bee"]);
    });
});
