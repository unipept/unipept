import * as d3 from "d3";
import type { FunctionalDefinition, FunctionalNamespace } from "@/logic/communicators/unipept/functional/FunctionalDefinition";
import { GoNamespace } from "@/logic/communicators/unipept/functional/GoResponse";
import { InterproNamespace } from "@/logic/communicators/unipept/functional/InterproResponse";
import type { AnnotationKind, FunctionChange, ProteinChange } from "./ProteinChanges";

export type FunctionDefinition = Pick<FunctionalDefinition<FunctionalNamespace>, "name"> & { namespace?: string };

/** The share of the peptides of a change that its main name must cover. */
const MIN_COVER = 0.5;

/**
 * The annotation that gives a change its name. An enzyme says best what a protein does, and then the names in this
 * order: the family of the protein, what the cell does with it, other InterPro entries, what the protein does, where it
 * is, and a pathway. Between two of the same kind, the one on the most peptides is taken.
 *
 * @param definitionOf gives nothing for an annotation without a known name
 */
export function mainFunction(
    { peptides, functions }: ProteinChange,
    definitionOf: (annotation: string) => FunctionDefinition | undefined
): FunctionChange {
    const isInUse = ({ annotation }: FunctionChange) => !oldNumber(definitionOf(annotation)?.name);
    const covering = functions.filter(({ allPeptides }) => allPeptides >= MIN_COVER * peptides);
    const candidates = [covering.filter(isInUse), functions.filter(isInUse).slice(0, 1), covering, functions.slice(0, 1)]
        .find(list => list.length > 0)!;
    return d3.least(candidates, (a, b) =>
        orderOf(a, definitionOf(a.annotation)) - orderOf(b, definitionOf(b.annotation))
        || b.allPeptides - a.allPeptides
        || a.pValue - b.pValue)!;
}

function orderOf({ kind }: FunctionChange, definition?: FunctionDefinition): number {
    switch (kind) {
        case "EC": return 0;
        case "IPR": return definition?.namespace === InterproNamespace.Family ? 1 : 3;
        case "GO": return definition?.namespace === GoNamespace.BiologicalProcess ? 2
            : definition?.namespace === GoNamespace.CellularComponent ? 5 : 4;
        case "KEGG": return 6;
    }
}

/** The words for an enzyme number that is not used any more, or nothing for another name. */
function oldNumber(name = ""): string | undefined {
    const [, next] = /^Transferred entry: (.*?)\.?$/.exec(name) ?? [];
    if (next) {
        // A number can be split into many
        return next.length > 40 ? "Old enzyme number, now split" : `Old enzyme number, now ${next}`;
    }
    return name.startsWith("Deleted entry") ? "Old enzyme number, withdrawn" : undefined;
}

/** The name of an annotation, or its code when it has no known name. */
export const functionName = (annotation: string, name?: string): string =>
    name ? oldNumber(name) ?? name : codeOf(annotation);

const KIND_NAMES: Record<AnnotationKind, string> = {
    EC: "Enzyme", GO: "GO term", IPR: "InterPro", KEGG: "Pathway"
};

/** The kind and the code of an annotation, for example "Enzyme 2.3.1.54" or "GO term GO:0006629". */
export const functionCode = ({ kind, annotation }: Pick<FunctionChange, "kind" | "annotation">): string =>
    `${KIND_NAMES[kind]} ${codeOf(annotation)}`;

/** The code as its own database writes it. */
export const codeOf = (annotation: string) => annotation.replace(/^(EC|IPR|KEGG):/, "");
