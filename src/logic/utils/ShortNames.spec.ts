import { describe, expect, it } from "vitest";
import { shortNames } from "./ShortNames";

describe("shortNames", () => {
    it("leaves short names as they are", () => {
        const names = ["Healthy 1", "Healthy 2", "Ill 1"];

        expect(shortNames(names)).toEqual(names);
        expect(shortNames([])).toEqual([]);
        expect(shortNames(["The only sample"])).toEqual(["The only sample"]);
    });

    it("leaves out the words that all names start or end with", () => {
        expect(shortNames(["Colon_cells_with_mucus_day3", "Colon_cells_without_mucus_day3", "Colon_cells_control_day3"]))
            .toEqual(["with_mucus", "without_mucus", "control"]);
        expect(shortNames(["gut study - s1.raw", "gut study - s12.raw"])).toEqual(["s1", "s12"]);
    });

    it("does not cut a word in two, or leave nothing", () => {
        expect(shortNames(["patient_101", "patient_102", "patient_110"])).toEqual(["101", "102", "110"]);
        expect(shortNames(["treatment_A", "treatment_A_again"])).toEqual(["A", "A_again"]);
        expect(shortNames(["treatment day", "treatment "])).toEqual(["treatment day", "treatment "]);
    });

    it("leaves out the middle of a name that is still too long", () => {
        const names = ["high_dose_of_the_first_medicine_week_1", "low_dose_of_the_first_medicine_week_2"];

        expect(shortNames(names, 15)).toEqual(["high_do…_week_1", "low_dos…_week_2"]);
        expect(shortNames(names, 15).every(name => name.length === 15)).toBe(true);
    });

    it("keeps the whole name when it differs from another one in its middle only", () => {
        const names = ["abcdefghijklmnop1abcdefghijklmnop", "abcdefghijklmnop2abcdefghijklmnop", "a_very_long_and_other_name"];

        expect(shortNames(names, 12)).toEqual([names[0], names[1], "a_very…_name"]);
    });

    it("gives samples with the same name the same short name", () => {
        expect(shortNames(["mouse experiment 1", "mouse experiment 2", "mouse experiment 1"])).toEqual(["1", "2", "1"]);
    });
});
