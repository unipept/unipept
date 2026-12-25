import { describe, expect, it } from "vitest";
import usePeptideInput from "./usePeptideInput";

describe("usePeptideInput", () => {
    it("shows no error while the text is typed", () => {
        const { input, error } = usePeptideInput();

        input.value = "AB1";

        expect(error.value).toBeUndefined();
    });

    it("shows the first broken rule on a search, and accepts a valid peptide", () => {
        const { input, error, check } = usePeptideInput();

        input.value = "AB1";
        expect(check()).toBe(false);
        expect(error.value).toBe("Peptide can only consist of letters");

        input.value = "AALTER";
        expect(check()).toBe(true);
        expect(error.value).toBeUndefined();
    });

    it("shows no error for an empty field until a search", () => {
        const { error, check } = usePeptideInput();

        expect(error.value).toBeUndefined();
        expect(check()).toBe(false);
        expect(error.value).toBe("Peptide can only consist of letters");
    });

    it("removes the error on the next edit", () => {
        const { input, error, check } = usePeptideInput("AB");
        check();

        input.value = "ABC";

        expect(error.value).toBeUndefined();
    });

    it("shows no error for a text from elsewhere, such as an example", () => {
        const { input, error, check } = usePeptideInput();
        check();

        input.value = "VVGLSTLPEIYEK";

        expect(error.value).toBeUndefined();
    });
});
