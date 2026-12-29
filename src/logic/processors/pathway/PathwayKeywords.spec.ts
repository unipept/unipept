import { describe, expect, it } from "vitest";
import { pathwayKeywords } from "./PathwayKeywords";

describe("pathwayKeywords", () => {
    it("has the group of a pathway, its enzymes and its substances, with all their names", () => {
        const mappings = {
            pathwayMapping: new Map([["map1", { name: "Sugar", category: "Metabolism", subCategory: "Sugars", compoundIds: ["C1", "C2"] }]]),
            ecMapping: new Map([["1.1.1.1", { names: ["alcohol dehydrogenase", "aldehyde reductase"], pathways: [] }]]),
            compoundMapping: new Map([["C1", { names: ["Ethanol"] }]])
        };
        expect(pathwayKeywords("map1", ["1.1.1.1", "2.2.2.2"], mappings)).toEqual([
            "Sugars", "Metabolism", "alcohol dehydrogenase (1.1.1.1)", "aldehyde reductase (1.1.1.1)", "2.2.2.2", "Ethanol (C1)", "C2"
        ]);
    });

    it("has only the enzymes of a pathway that is not known", () => {
        expect(pathwayKeywords("map1", ["1.1.1.1"], {})).toEqual(["1.1.1.1"]);
    });
});
