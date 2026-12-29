import { describe, expect, it, vi } from "vitest";
import {
    BACTEROIDACEAE, HALLII, HUMAN, LACHNO, OSCILLO, peptides, PRAUSNITZII, studyOf
} from "../../../../tests/unit/studyReport";
import type { StudyComparison } from "./StudyComparison";
import {
    annotationsToAsk, changeOf, changesOfKind, familiesToAsk, isProven, isSameQuestion, listLimit, questionLimit, questionShares
} from "./StudyQuestion";

vi.mock("lru-cache-idb", () => import("../../../../tests/unit/lruCacheIdbMock"));

const result = { pValue: 0.01, correctedPValue: 0.02, change: 1, isConfirmed: true, isClear: true };
const inFamily = (family: number, annotation: string) => ({ ...result, family, annotation, familyChange: 0, peptides: 5 });
const comparison = {
    families: [{ ...result, key: OSCILLO, share: 0.5 }, { ...result, key: BACTEROIDACEAE, share: 0.1 }],
    annotations: {
        EC: [inFamily(LACHNO, "EC:2"), inFamily(OSCILLO, "EC:1"), inFamily(LACHNO, "EC:1")],
        KEGG: [inFamily(OSCILLO, "KEGG:map1"), inFamily(HUMAN, "KEGG:map1")], GO: [inFamily(1, "GO:1")], IPR: []
    }
} as unknown as StudyComparison;

describe("what can be asked", () => {
    it("is about the families, enzymes and pathways that were tested", () => {
        expect(familiesToAsk(comparison)).toEqual([OSCILLO, BACTEROIDACEAE, LACHNO, HUMAN]);
        expect(annotationsToAsk(comparison, "EC", LACHNO)).toEqual(["EC:1", "EC:2"]);
        expect(annotationsToAsk(comparison, "KEGG", LACHNO)).toEqual([]);
        expect(changesOfKind(comparison, "EC")).toHaveLength(3);
        expect(changesOfKind(comparison, "family")).toHaveLength(2);
    });

    it("gives the result of the question", () => {
        expect(changeOf(comparison, { kind: "EC", family: LACHNO, annotation: "EC:1" })).toBe(comparison.annotations.EC[2]);
        expect(changeOf(comparison, { kind: "family", family: BACTEROIDACEAE })).toBe(comparison.families[1]);
        expect(changeOf(comparison, { kind: "family", family: LACHNO })).toBeUndefined();
    });

    it("knows when a question is the same", () => {
        const question = { kind: "EC", family: LACHNO, annotation: "EC:1" } as const;
        expect(isSameQuestion(question, { ...question })).toBe(true);
        expect(isSameQuestion(question, { ...question, family: OSCILLO })).toBe(false);
        expect(isSameQuestion(question, { ...question, annotation: "EC:2" })).toBe(false);
    });
});

describe("the limits", () => {
    it("is lower with more questions", () => {
        expect(questionLimit(1)).toBe(0.05);
        expect(questionLimit(4)).toBe(0.0125);
    });

    it("is that of the least certain change that still passes, for a list", () => {
        const changes = [0.001, 0.04, 0.05, 0.3].map(correctedPValue => ({ pValue: 0, correctedPValue }));
        expect(listLimit(changes)).toBeCloseTo(0.05 * 3 / 4, 10);
        expect(listLimit(changes.slice(3))).toBe(0.05);
        expect(listLimit(Array(10).fill(changes[3]))).toBeCloseTo(0.005, 10);
    });

    it("needs a rare difference that the averages confirm, however small", () => {
        expect(isProven({ pValue: 0.05, isConfirmed: true }, 1)).toBe(true);
        expect(isProven({ pValue: 0.05, isConfirmed: true }, 2)).toBe(false);
        expect(isProven({ pValue: 0.001, isConfirmed: false }, 1)).toBe(false);
    });
});

describe("questionShares", () => {
    const pathways = new Map([["9.9.9.1", ["map1"]], ["9.9.9.2", ["map1"]], ["9.9.9.3", ["map1"]]]);
    const study = studyOf(
        peptides(1, PRAUSNITZII, [6, 0, 2, 0], "EC:9.9.9.1"), peptides(1, PRAUSNITZII, [2, 0, 1, 1], "EC:9.9.9.2"),
        peptides(1, OSCILLO, [0, 0, 1, 1], "EC:9.9.9.3"), peptides(1, PRAUSNITZII, [2, 8, 4, 0]),
        peptides(1, PRAUSNITZII, [0, 9, 0, 0], "EC:9.9.9.1"), peptides(3, HALLII, [10, 1, 4, 1], "EC:9.9.9.1")
    );
    const input = { study, first: [0], second: [2, 3], pathways };

    it("gives the part of the family that is the enzyme, without peptides of other samples", () => {
        expect(questionShares({ kind: "EC", family: OSCILLO, annotation: "EC:9.9.9.1" }, input))
            .toEqual({ first: [0.6], second: [0.25, 0], averages: [0.6, 0.125], peptides: 1 });
    });

    it("gives the part of the family that is the pathway", () => {
        expect(questionShares({ kind: "KEGG", family: OSCILLO, annotation: "KEGG:map1" }, input))
            .toEqual({ first: [0.8], second: [0.5, 1], averages: [0.8, 0.75], peptides: 3 });
    });

    it("leaves out a sample without the family, and knows its pathways from all samples", () => {
        const others = studyOf(
            peptides(1, PRAUSNITZII, [1, 0, 2, 0], "EC:9.9.9.1"), peptides(1, PRAUSNITZII, [0, 0, 1, 0], "EC:9.9.9.2"),
            peptides(1, PRAUSNITZII, [0, 4, 0, 0], "EC:9.9.9.3"), peptides(1, PRAUSNITZII, [3, 0, 1, 0])
        );
        expect(questionShares({ kind: "KEGG", family: OSCILLO, annotation: "KEGG:map1" }, { ...input, study: others }))
            .toEqual({ first: [0.25], second: [0.75], averages: [0.25, 0.75], peptides: 2 });
    });

    it("gives the part of the microbes that is the family", () => {
        expect(questionShares({ kind: "family", family: OSCILLO }, input))
            .toEqual({ first: [0.25], second: [0.4, 0.4], averages: [0.25, 0.4], peptides: 4 });
    });
});
