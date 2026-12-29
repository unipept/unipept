import { describe, expect, it } from "vitest";
import type { ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import type { OrganismNode } from "@/logic/processors/study/OrganismTree";
import type { StudyStore } from "@/store/StudyStore";
import {
    familyChangesTable, functionsTable, makersTable, namedPartsTable, numberCell, organismsTable, pairsTable,
    reasonsTable, stepMakersTable, stepsTable, taxaTable
} from "./studyTables";
import type { Table } from "./studyTables";

const names = {
    firstGroup: { name: "Healthy" }, secondGroup: { name: "Ill" }, firstSamples: [{ name: "A" }], secondSamples: [{ name: "A" }]
} as StudyStore;
const nameOf = (id: number | string) => `Name of ${id}`;
const averages: [number, number] = [0.25, 0.5], shares = { averages, first: [0.25], second: [0.5] };
const change = { key: 1, share: 0.5, change: 1, pValue: 0.01, correctedPValue: 0.02, isConfirmed: true, isClear: true };

/** The rows of a table by the titles of its columns. Every row has a cell for each title. */
const records = ([titles, ...rows]: Table) => rows.map(row => {
    expect(row).toHaveLength(titles.length);
    return Object.fromEntries(titles.map((title, i) => [title, row[i]]));
});
const TESTED = { "Change of the typical sample (log2)": "1", "p-value": "0.01", "Corrected p-value": "0.02" };
const UNTESTED = { "Change of the typical sample (log2)": "", "p-value": "", "Corrected p-value": "" };
const TESTED_IN_FAMILY = { "Change of the typical peptide (log2)": "1", "p-value": "0.01", "Corrected p-value": "0.02" };
const UNTESTED_IN_FAMILY = { "Change of the typical peptide (log2)": "", "p-value": "", "Corrected p-value": "" };
const OF_MICROBES = { "Part of all microbes in Healthy": "0.25", "Part of all microbes in Ill": "0.5" };
const PER_SAMPLE = { "A (Healthy)": "0.25", "A (Ill)": "0.5" };

it("writes six digits that matter", () => {
    expect([1 / 3, 0.0000123456789, 0, 12].map(numberCell)).toEqual(["0.333333", "0.0000123457", "0", "12"]);
});

describe("the tables of a study", () => {
    it("has the taxa with every sample, and no result for what was not tested", () => {
        const taxa = [{ id: 1, name: "One", familyName: "Family", change, ...shares }, { id: 2, name: "Two", ...shares }];
        const common = { ...OF_MICROBES, ...PER_SAMPLE };

        expect(records(taxaTable(taxa, "all microbes", names))).toEqual([
            { Name: "One", "Taxon ID": "1", Family: "Family", ...common, ...TESTED },
            { Name: "Two", "Taxon ID": "2", Family: "", ...common, ...UNTESTED }
        ]);
    });

    it("has how much of every sample we know", () => {
        expect(records(namedPartsTable([{ name: "The species", shares: [0.25, 0.5] }], names)))
            .toEqual([{ "We know": "The species", ...PER_SAMPLE }]);
    });

    it("has every taxon of the tree after the one that it is in", () => {
        const node = (id: number, rank: OrganismNode["extra"]["rank"], children: OrganismNode[], isClear?: boolean) => ({
            id, name: nameOf(id), count: 1, selfCount: 0, children,
            extra: { rank, averages, change: isClear === undefined ? undefined : { change: 1, isClear } }
        });
        const tree = node(1, "root", [node(2, "domain", [node(3, "phylum", [], true), node(4, "phylum", [], false)])]);

        expect(records(organismsTable(tree, names)).map(row => [row.Name, row.Rank, row["Part of"], row["Clear change"]])).toEqual([
            ["Name of 2", "domain", "", ""], ["Name of 3", "phylum", "Name of 2", "yes"], ["Name of 4", "phylum", "Name of 2", "no"]
        ]);
    });

    it("has the functions with every sample, and what the test says", () => {
        const enzyme = {
            annotation: "EC:1.1.1.1", name: "One", code: "Enzyme 1.1.1.1", verdict: "Too little to test", peptides: [], changes: [], ...shares
        };
        const { "p-value": _, ...others } = UNTESTED;
        const untested = { ...others, "p-value of more than 1.2 times": "" };
        expect(records(functionsTable([enzyme], names))).toEqual([{
            Name: "One", Code: "Enzyme 1.1.1.1", Peptides: "0", ...OF_MICROBES, ...untested, "Inside the families": "Too little to test", ...PER_SAMPLE
        }]);
    });

    it("has the test of a function in all microbes", () => {
        const change = { change: 1, pValue: 0.01, correctedPValue: 0.02, isClear: true, isConfirmed: true, share: 0.5 };
        const pathway = {
            annotation: "KEGG:map1", name: "One", code: "KEGG map1", verdict: "", peptides: [], change, changes: [], ...shares
        };
        expect(records(functionsTable([pathway], names))[0])
            .toMatchObject({ "Change of the typical sample (log2)": "1", "p-value": "0.01", "Corrected p-value": "0.02" });
    });

    it("has the changes of each family", () => {
        expect(records(familyChangesTable([{ id: 1, name: "One", less: 2, more: 3 }])))
            .toEqual([{ Family: "One", "Functions with less": "2", "Functions with more": "3" }]);
    });

    it("has the reason of every pathway, and who is behind it", () => {
        const reason = {
            name: "Sugar", otherNames: ["Syrup", "Honey"], ...shares, ...change, key: "KEGG:map1", reason: "making",
            contributions: [{ species: 7, family: 0, number: 0, making: 0.2 }, { species: undefined, family: 8, number: 0.05, making: 0 }]
        } as unknown as ShownReason;

        expect(records(reasonsTable([reason], nameOf, names))).toEqual([{
            Pathway: "Sugar", Code: "map1", "Pathways with the same proteins": "Syrup, Honey", ...OF_MICROBES, ...TESTED,
            Reason: "Each makes more", "Adds most by its number": "Name of 8", "Adds most by what it makes": "Name of 7"
        }]);
    });

    it("has all makers of every pathway at one rank", () => {
        const maker = (microbe: number) => [microbe, { microbe, pathway: "KEGG:map1", averages }] as const;
        const pathway = {
            key: "KEGG:map1", name: "Sugar", otherNames: [], ...shares, change,
            makers: { species: new Map([maker(7)]), family: new Map([maker(8)]) }
        } as unknown as ShownPathway;

        // The second one makes nothing of it
        const taxon = (id: number) => ({ id, name: nameOf(id), kind: "species" }) as ShownTaxon;
        const common = { Pathway: "Sugar", Code: "map1", ...OF_MICROBES };
        expect(records(makersTable([pathway], [taxon(7), taxon(9)], names))).toEqual([
            { ...common, "Made by": "All microbes", Rank: "", ...TESTED },
            { ...common, "Made by": "Name of 7", Rank: "species", ...UNTESTED }
        ]);
    });

    it("has the steps of a pathway, and who makes one of them", () => {
        const enzyme = {
            number: "1.1.1.1", peptides: 12, ...shares, change,
            families: [{ microbe: 8, averages }, { microbe: 9, averages }], species: [{ microbe: 7, averages }],
            inFamilies: [{ family: 8, averages: [0.1, 0.2], ...change }]
        } as unknown as ShownEnzyme;

        expect(records(stepsTable([enzyme], nameOf, names))).toEqual([{
            "EC number": "1.1.1.1", Name: "Name of 1.1.1.1", Peptides: "12", ...OF_MICROBES, ...PER_SAMPLE,
            "Change of the typical sample (log2)": "1", "p-value of more than 1.2 times": "0.01", "Corrected p-value": "0.02"
        }]);
        const own = (first: string, second: string) =>
            ({ "Part of the family itself in Healthy": first, "Part of the family itself in Ill": second });
        expect(records(stepMakersTable(enzyme, nameOf, names))).toEqual([
            { Name: "Name of 8", Rank: "family", ...OF_MICROBES, ...own("0.1", "0.2"), ...TESTED_IN_FAMILY },
            { Name: "Name of 9", Rank: "family", ...OF_MICROBES, ...own("", ""), ...UNTESTED_IN_FAMILY },
            { Name: "Name of 7", Rank: "species", ...OF_MICROBES, ...own("", ""), ...UNTESTED_IN_FAMILY }
        ]);
    });

    it("has the difference between every two samples", () => {
        expect(pairsTable([[0, 0.3], [0.3, 0]], names))
            .toEqual([["Sample", "A (Healthy)", "A (Ill)"], ["A (Healthy)", "0", "0.3"], ["A (Ill)", "0.3", "0"]]);
    });
});
