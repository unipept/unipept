import { sampleNames } from "@/components/analysis/study/sampleNames";
import type { ComparedGroups } from "@/components/analysis/study/sampleNames";
import type { ShownFamilyChanges } from "@/components/analysis/study/changed/ShownChange";
import type { ShownFunction } from "@/components/analysis/study/changed/ShownFunction";
import type { ShownPathway } from "@/components/analysis/study/makers/ShownPathway";
import type { ShownEnzyme } from "@/components/analysis/study/steps/ShownEnzyme";
import type { ShownTaxon } from "@/components/analysis/study/who/ShownTaxon";
import type { ShownReason } from "@/components/analysis/study/why/ShownReason";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { AmountChange } from "@/logic/processors/comparison/GroupComparison";
import { TESTED_TIMES } from "@/logic/processors/study/FunctionShares";
import { mainMicrobes, reasonText } from "@/logic/processors/study/ReasonWords";
import type { OrganismNode } from "@/logic/processors/study/OrganismTree";

/** The rows of a file, with the titles of the columns first. */
export type Table = string[][];

/** Six digits that matter, because more of them say nothing. */
export const numberCell = (value: number): string => `${Number(value.toPrecision(6))}`;

const shareTitles = ({ firstGroup, secondGroup }: ComparedGroups, whole: string) =>
    [firstGroup, secondGroup].map(group => `Part of ${whole} in ${group!.name}`);

const changeTitles = (compared: "sample" | "peptide", pValue = "p-value") =>
    [`Change of the typical ${compared} (log2)`, pValue, "Corrected p-value"];
/** Without a result there was too little to test. */
const changeCells = (change?: Pick<AmountChange<unknown>, "change" | "pValue" | "correctedPValue">) =>
    change ? [change.change, change.pValue, change.correctedPValue].map(numberCell) : ["", "", ""];

const codeOf = (key: string) => key.replace(/^[A-Z]+:/, "");

/** The taxa of one rank, with their share of every group and of every sample. */
export const taxaTable = (
    taxa: (Pick<ShownTaxon, "id" | "name" | "first" | "second" | "averages" | "change"> & { familyName?: string })[],
    whole: string,
    names: ComparedGroups
): Table => [
    ["Name", "Taxon ID", "Family", ...shareTitles(names, whole), ...changeTitles("sample"), ...sampleNames(names)],
    ...taxa.map(({ name, id, familyName = "", averages, change, first, second }) => [
        name, id === 0 ? "" : `${id}`, familyName, ...averages.map(numberCell), ...changeCells(change), ...[...first, ...second].map(numberCell)
    ])
];

/** How much of every sample we know, and how well. */
export const namedPartsTable = (parts: { name: string, shares: number[] }[], names: ComparedGroups): Table => [
    ["We know", ...sampleNames(names)],
    ...parts.map(({ name, shares }) => [name, ...shares.map(numberCell)])
];

/** Every taxon of the tree, each followed by what is in it. */
export function organismsTable(tree: OrganismNode, names: ComparedGroups): Table {
    const rowsOf = ({ name, id, children, extra: { rank, averages, change } }: OrganismNode, parent: string): Table => [
        [name, `${id}`, rank, parent, ...averages.map(numberCell), change ? change.isClear ? "yes" : "no" : ""],
        ...children.flatMap(child => rowsOf(child, name))
    ];
    return [
        ["Name", "Taxon ID", "Rank", "Part of", ...shareTitles(names, "the whole sample"), "Clear change"],
        ...tree.children.flatMap(child => rowsOf(child, ""))
    ];
}

/** Functions of one kind, with their share of every group and of every sample. */
export function functionsTable(functions: ShownFunction[], names: ComparedGroups): Table {
    const isTested = functions.some(({ verdict }) => verdict !== undefined);
    const arePathways = functions[0]?.annotation.startsWith("KEGG:");
    const pValue = arePathways ? undefined : `p-value of more than ${TESTED_TIMES} times`;
    return [
        [
            "Name", "Code", "Peptides", ...shareTitles(names, "all microbes"),
            ...isTested ? [...changeTitles("sample", pValue), "Inside the families"] : [],
            ...sampleNames(names)
        ],
        ...functions.map(({ name, code, peptides, averages, change, verdict, first, second }) => [
            name, code, `${peptides.length}`, ...averages.map(numberCell),
            ...isTested ? [...changeCells(change), verdict ?? ""] : [],
            ...[...first, ...second].map(numberCell)
        ])
    ];
}

export const familyChangesTable = (families: ShownFamilyChanges[]): Table => [
    ["Family", "Functions with less", "Functions with more"],
    ...families.map(({ name, less, more }) => [name, `${less}`, `${more}`])
];

export const reasonsTable = (reasons: ShownReason[], nameOf: (id: NcbiId) => string, names: ComparedGroups): Table => [
    [
        "Pathway", "Code", "Pathways with the same proteins", ...shareTitles(names, "all microbes"), ...changeTitles("sample"), "Reason",
        "Adds most by its number", "Adds most by what it makes"
    ],
    ...reasons.map(reason => {
        const { number, making } = mainMicrobes(reason);
        return [
            reason.name, codeOf(reason.key), reason.otherNames.join(", "), ...reason.averages.map(numberCell),
            ...changeCells(reason), reasonText(reason),
            ...[number, making].map(microbe => microbe ? nameOf(microbe.species ?? microbe.family) : "")
        ];
    })
];

/** Every pathway with a row for all microbes together, and one for every species and family that makes a part of it. */
export const makersTable = (pathways: ShownPathway[], nameOf: (id: NcbiId) => string, names: ComparedGroups): Table => [
    ["Pathway", "Code", "Made by", "Rank", ...shareTitles(names, "all microbes"), ...changeTitles("sample")],
    ...pathways.flatMap(({ name, key, averages, change, makers }) => [
        { maker: "All microbes", rank: "", averages, change },
        ...(["family", "species"] as const).flatMap(rank => [...makers[rank].values()]
            .map(({ microbe, averages, change }) => ({ maker: nameOf(microbe), rank, averages, change })))
    ].map(({ maker, rank, averages, change }) =>
        [name, codeOf(key), maker, rank, ...averages.map(numberCell), ...changeCells(change)]))
];

export const stepsTable = (steps: ShownEnzyme[], nameOf: (enzyme: string) => string, names: ComparedGroups): Table => [
    ["EC number", "Name", "Peptides", ...shareTitles(names, "all microbes"), ...changeTitles("sample", `p-value of more than ${TESTED_TIMES} times`), ...sampleNames(names)],
    ...steps.map(({ number, peptides, averages, change, first, second }) => [
        number, nameOf(number), `${peptides}`, ...averages.map(numberCell), ...changeCells(change),
        ...[...first, ...second].map(numberCell)
    ])
];

/** Who makes one enzyme: the families, also as a part of their own protein, and then the species. */
export function stepMakersTable(
    { families, species, inFamilies }: ShownEnzyme, nameOf: (id: NcbiId) => string, names: ComparedGroups
): Table {
    const own = new Map(inFamilies.map(result => [result.family, result]));
    return [
        ["Name", "Rank", ...shareTitles(names, "all microbes"), ...shareTitles(names, "the family itself"), ...changeTitles("peptide")],
        ...families.map(({ microbe, averages }) => {
            const result = own.get(microbe);
            return [
                nameOf(microbe), "family", ...averages.map(numberCell), ...result?.averages.map(numberCell) ?? ["", ""],
                ...changeCells(result)
            ];
        }),
        ...species.map(({ microbe, averages }) =>
            [nameOf(microbe), "species", ...averages.map(numberCell), "", "", ...changeCells()])
    ];
}

/** How much every two samples differ. */
export const pairsTable = (distances: number[][], names: ComparedGroups): Table => {
    const samples = sampleNames(names);
    return [["Sample", ...samples], ...distances.map((row, i) => [samples[i], ...row.map(numberCell)])];
};
