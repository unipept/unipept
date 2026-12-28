import { describe, expect, it } from "vitest";
import {
    chanceText, correctionText, identityText, marginChanceText, partText, reasonChanceText, shareText, sizeText, timesText,
    verdictText, yesText
} from "./ChangeWords";

describe("shareText", () => {
    it.each([
        [0.4649, "46%"], [0.027, "2.7%"], [0.05, "5.0%"], [0.0041, "0.41%"], [0.00012, "0.012%"], [1, "100%"],
        [0.00004, "<0.01%"], [0, "0%"]
    ])("writes %d as %s", (share, text) => {
        expect(shareText(share)).toBe(text);
    });
});

describe("timesText", () => {
    it.each([
        [0.1, 0.23, "2.3 times more"],
        [0.23, 0.1, "2.3 times less"],
        [0.1, 0.2, "2 times more"],
        [0.1, 0.104, "about the same"],
        [0.1, 0.106, "1.1 times more"],
        // Just below the limit of a clear change
        [0.147, 0.1, "1.47 times less"],
        [0.1, 0.1496, "1.5 times more"],
        [0.01, 0.5, "more than 10 times more"],
        [0, 0.1, "only in Ill"],
        [0.1, 0, "only in Healthy"],
        [0, 0, "not seen"]
    ])("writes %d to %d as %s", (first, second, text) => {
        expect(timesText(first, second, ["Healthy", "Ill"])).toBe(text);
    });
});

describe("yesText", () => {
    it.each([
        [0.1, 0.23, "there is 2.3 times more of it in Ill"],
        [0.23, 0.1, "there is 2.3 times less of it in Ill"],
        [0.1, 0.104, "there is a little more of it in Ill"],
        [0.104, 0.1, "there is a little less of it in Ill"],
        [0, 0.1, "it is only in Ill"],
        [0.1, 0, "it is only in Healthy"]
    ])("answers %d to %d with %s", (first, second, text) => {
        expect(yesText([first, second], ["Healthy", "Ill"])).toBe(`Yes, ${text}`);
    });
});

describe("chanceText", () => {
    it.each([
        [0.034, "in about 1 of 29 studies (p\u00a0=\u00a00.034)"],
        [0.0012, "in about 1 of 830 studies (p\u00a0=\u00a00.0012)"],
        [0.00023, "in about 1 of 4\u2009300 studies (p\u00a0=\u00a00.00023)"],
        [0.35, "in about 35 of 100 studies (p\u00a0=\u00a00.35)"],
        [0.998, "in nearly every study (p\u00a0=\u00a01.00)"],
        [0.00002, "in fewer than 1 of 10\u2009000 studies (p\u00a0<\u00a00.0001)"],
        [0, "in fewer than 1 of 10\u2009000 studies (p\u00a0<\u00a00.0001)"]
    ])("explains a p-value of %d", (pValue, text) => {
        expect(chanceText(pValue)).toBe(`By chance alone, a difference like this comes up ${text}.`);
    });
});

describe("correctionText", () => {
    it("names the number of tests, and shows on which side of the limit a value close to it is", () => {
        expect(correctionText("4 species", 0.0123))
            .toBe("We tested 4 species at once. Corrected for that, p\u00a0=\u00a00.012. Clear means at most 0.05.");
        expect(correctionText("4 species", 0.0502)).toContain("p\u00a0=\u00a00.0502.");
        expect(correctionText("4 species", 0.0498)).toContain("p\u00a0=\u00a00.0498.");
        expect(correctionText("4 species", 0.05)).toContain("p\u00a0=\u00a00.050.");
    });
});

describe("reasonChanceText", () => {
    it("tells how rare a difference between two equal reasons is", () => {
        expect(reasonChanceText(0.0056)).toBe("If both reasons were equally large, a difference like this would come up "
            + "in about 1 of 180 studies (p\u00a0=\u00a00.0056).");
    });
});

describe("marginChanceText", () => {
    it("tells how rare a difference is when the real one is small", () => {
        expect(marginChanceText(0.0056)).toBe("If the real difference were 1.2 times, a difference like this would come up "
            + "in about 1 of 180 studies (p\u00a0=\u00a00.0056).");
    });
});

describe("partText", () => {
    it.each([
        [0.0179, "+1.8"], [-0.0013, "−0.13"], [0.21, "+21"], [0.0001, "+0.010"], [-0.00009, "less than 0.01"], [0, "0"]
    ])("writes %d as %s of every 100 proteins", (part, text) => {
        expect(partText(part)).toBe(`${text} of every 100 proteins`);
    });
});

describe("sizeText", () => {
    it("writes a logarithm as a number of times", () => {
        expect([1, -1, 0.01, -5].map(sizeText))
            .toEqual(["2 times more", "2 times less", "about the same", "more than 10 times less"]);
    });
});

describe("verdictText", () => {
    it("tells a change that is not clear from one that is not tested", () => {
        expect([{ isClear: true }, { isClear: false }, undefined].map(verdictText))
            .toEqual(["clear", "not clear", "too little to test"]);
    });
});

describe("identityText", () => {
    it("is less certain about a species with fewer peptides of its own", () => {
        expect([100, 99, 20, 19, 5, 4].map(identityText)).toEqual([
            "This species, or another one of its genus",
            "This species, or a close relative",
            "This species, or a close relative",
            "Probably this species, or a close relative",
            "Probably this species, or a close relative",
            "Cannot be told apart from a close relative"
        ]);
    });
});
