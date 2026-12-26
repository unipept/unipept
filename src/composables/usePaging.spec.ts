import { describe, expect, it } from "vitest";
import { nextTick, ref } from "vue";
import usePaging from "./usePaging";

const letters = (text: string) => text.split("");

describe("usePaging", () => {
    it("gives five rows per page, and the rest on the last page", () => {
        const { current, page } = usePaging(letters("abcdefg"));

        expect(page.value).toEqual(letters("abcde"));
        current.value = 2;
        expect(page.value).toEqual(letters("fg"));
    });

    it("goes back to the first page for other rows", async () => {
        const rows = ref(letters("abcdefg"));
        const { current, page } = usePaging(rows);
        current.value = 2;

        rows.value = letters("klmnopq");
        await nextTick();

        expect(current.value).toBe(1);
        expect(page.value).toEqual(letters("klmno"));
    });
});
