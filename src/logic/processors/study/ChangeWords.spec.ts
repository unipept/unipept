import { describe, expect, it } from "vitest";
import {
    chanceFacts, chanceText, changesText, correctedFact, identityText, partText, shareText, sizeText, timesText, verdictText, yesText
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
        [0.034, "about 1 of 29 studies (p\u00a0=\u00a00.034)"],
        [0.00002, "fewer than 1 of 10\u2009000 studies (p\u00a0<\u00a00.0001)"]
    ])("explains a p-value of %d", (pValue, text) => {
        expect(chanceText(pValue)).toBe(`By chance alone, a difference like this comes up in ${text}.`);
    });
});

describe("chanceFacts", () => {
    it.each([
        [0.034, "about 1 of 29 studies", "0.034"],
        [0.0012, "about 1 of 830 studies", "0.0012"],
        [0.00023, "about 1 of 4\u2009300 studies", "0.00023"],
        [0.35, "about 35 of 100 studies", "0.35"],
        [0.998, "nearly every study", "1.00"],
        [0.00002, "fewer than 1 of 10\u2009000 studies", "<\u00a00.0001"],
        [0, "fewer than 1 of 10\u2009000 studies", "<\u00a00.0001"]
    ])("tells in how many studies a p-value of %d happens", (pValue, studies, value) => {
        expect(chanceFacts(pValue)).toEqual([{ name: "Chance alone gives this in", value: studies }, { name: "p-value", value }]);
    });

    it("says what gives it, when that is not chance alone", () => {
        expect(chanceFacts(0.034, "Equal reasons give this in")[0].name).toBe("Equal reasons give this in");
    });
});

describe("correctedFact", () => {
    it("names what was tested, and shows on which side of the limit a value close to it is", () => {
        expect(correctedFact(0.0123, "4 species")).toEqual({ name: "Corrected for 4 species", value: "0.012" });
        expect([0.0502, 0.0498, 0.05].map(pValue => correctedFact(pValue, "4 species").value))
            .toEqual(["0.0502", "0.0498", "0.050"]);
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

describe("changesText", () => {
    it.each([
        { up: 1, down: 0, text: "1 clear change. It goes up." },
        { up: 0, down: 2, text: "2 clear changes. All go down." },
        { up: 2, down: 1, text: "3 clear changes. Most go up." },
        { up: 1, down: 3, text: "4 clear changes. Most go down." },
        { up: 1, down: 1, text: "2 clear changes. Half of them go up." }
    ])("gives '$text'", ({ up, down, text }) => {
        const changes = [...Array(up).fill({ isMore: true }), ...Array(down).fill({ isMore: false })];
        expect(changesText(changes)).toBe(text);
    });
});
