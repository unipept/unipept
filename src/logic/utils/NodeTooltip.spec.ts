import { describe, expect, it } from "vitest";
import { formatNumber } from "./Formatting";
import { nodeTooltip } from "./NodeTooltip";

describe("nodeTooltip", () => {
    it("counts sequences, with large numbers as on the rest of the site", () => {
        expect(nodeTooltip({ selfCount: 1, count: 12345 }))
            .toBe(`1 sequence specific to this level<br/>${formatNumber(12345)} sequences specific to this level or lower`);
        expect(formatNumber(12345)).not.toBe("12345");
    });

    it("counts in the given unit, and takes a missing count as 0", () => {
        expect(nodeTooltip({ count: 1 }, ["protein", "proteins"]))
            .toBe("0 proteins specific to this level<br/>1 protein specific to this level or lower");
    });
});
