import { describe, expect, it } from "vitest";
import useImageDownload, { HIGH_RESOLUTION, imageChoices, type ImageFormat } from "./useImageDownload";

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

describe("useImageDownload", () => {
    it("saves the chosen format", async () => {
        const saved: ImageFormat[] = [];
        const { choose } = useImageDownload(async format => saved.push(format));

        await choose({ type: "png", scale: 4 });

        expect(saved).toEqual([{ type: "png", scale: 4 }]);
    });

    it("is busy while a file is made, and ignores another choice then", async () => {
        let finish = () => {};
        const saved: ImageFormat[] = [];
        const { busy, choose } = useImageDownload(format => {
            saved.push(format);
            return new Promise<void>(resolve => finish = resolve);
        });

        const first = choose({ type: "png", scale: 4 });
        expect(busy.value).toBe(true);
        await choose({ type: "svg" });
        finish();
        await first;

        expect(saved).toEqual([{ type: "png", scale: 4 }]);
        expect(busy.value).toBe(false);
    });

    it("reports a failure, and clears it on the next choice", async () => {
        let fail = true;
        const { error, choose } = useImageDownload(async () => {
            if (fail) {
                throw new Error("canvas");
            }
        });

        await choose({ type: "png", scale: 1 });
        expect(error.value).toBe("The file could not be saved. Please try again.");

        fail = false;
        await choose({ type: "svg" });
        expect(error.value).toBe("");
    });

    it("shows no failure for a save that the user cancelled", async () => {
        const { busy, error, choose } = useImageDownload(async () => false);

        await choose({ type: "svg" });

        expect(error.value).toBe("");
        expect(busy.value).toBe(false);
    });
});
