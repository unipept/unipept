import type { ShownChange } from "@/components/analysis/study/changed/ShownChange";
import { numberCell } from "@/components/analysis/study/studyTables";
import type { Table } from "@/components/analysis/study/studyTables";
import { functionCode } from "@/logic/processors/study/FunctionNames";

/**
 * The changes as the rows of a file. Every name has a row of its own. The names of the same proteins have the same
 * number, and the first of them is the one in the table of the page.
 */
export function changesTable(changes: ShownChange[], [firstGroup, secondGroup]: [string, string]): Table {
    const header = [
        "Change", "Name", "Code", "Family", "Mostly made by", `Part of the family in ${firstGroup}`,
        `Part of the family in ${secondGroup}`, "Change of the typical peptide (log2)", "p-value", "Corrected p-value",
        "Peptides"
    ];
    return [header, ...changes.flatMap(({ main, name, mostOf, others, familyName, makers }, i) =>
        [{ ...main, name: mostOf ?? name }, ...others].map(row => [
            `${i + 1}`,
            row.name,
            functionCode(row),
            familyName,
            typeof makers === "string"
                ? makers
                : makers.map(({ species, group }) => group ? `${species} (${group})` : species).join(", "),
            ...[...row.averages, row.change, row.pValue, row.correctedPValue].map(numberCell),
            `${row.allPeptides}`
        ]))];
}
