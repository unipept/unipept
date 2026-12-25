import { describe, expect, it } from "vitest";
import { HIGH_RESOLUTION, imageChoices } from "./useImageDownload";

describe("imageChoices", () => {
    it("offers an SVG, a PNG as shown and a PNG of high resolution with their sizes", () => {
        const choices = imageChoices(1134, 500);

        expect(choices.map(choice => [choice.title, choice.subtitle])).toEqual([
            ["SVG", "Vector image, can be edited"],
            ["PNG", "1 134 × 500 pixels"],
            ["PNG, high resolution", "4 536 × 2 000 pixels"]
        ]);
        expect(choices.map(choice => choice.format)).toEqual([
            { type: "svg" },
            { type: "png", scale: 1 },
            { type: "png", scale: HIGH_RESOLUTION }
        ]);
    });
});
