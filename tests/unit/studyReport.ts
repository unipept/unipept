// Opens a page that compares two groups, after its report is made. The spec itself replaces the modules that need the
// network or a worker, as `vi.mock` only works there.
import { vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import type { Component } from "vue";
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router";
import { EcNamespace } from "@/logic/communicators/unipept/functional/EcResponse";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import type { Study, StudyPeptide } from "@/logic/processors/study/StudyAnalysis";
import { compareStudy } from "@/logic/processors/study/StudyComparison";
import type { StudyComparisonInput } from "@/logic/processors/study/StudyComparison";
import { routes } from "@/router/routes";
import { DEFAULT_ANALYSIS_CONFIG } from "@/store/AnalysisConfig";
import useOntologyStore from "@/store/OntologyStore";
import useProjectAnalysisStore from "@/store/ProjectAnalysisStore";
import FakeWorker from "./FakeWorker";
import mountComponent, { type Page } from "./mountComponent";
import { noOtherRanks } from "./noOtherRanks";

export const PRAUSNITZII = 853, HALLII = 39488, HUMAN = 9606, OSCILLO = 216572, LACHNO = 186803, BACTEROIDACEAE = 815, EUBACTERIALES = 186802;
const HOMINIDAE = 9604;
const TAXA: Record<NcbiId, { name: string, family?: NcbiId }> = {
    [PRAUSNITZII]: { name: "Faecalibacterium prausnitzii", family: OSCILLO },
    [HALLII]: { name: "Anaerobutyricum hallii", family: LACHNO },
    [HUMAN]: { name: "Homo sapiens", family: HOMINIDAE },
    [OSCILLO]: { name: "Oscillospiraceae" }, [LACHNO]: { name: "Lachnospiraceae" },
    [BACTEROIDACEAE]: { name: "Bacteroidaceae" }, [HOMINIDAE]: { name: "Hominidae" },
    [EUBACTERIALES]: { name: "Eubacteriales", family: 0 }
};

/** Lets the ontology store know the taxa above, other species of the first family and the names of these enzymes, without the network. */
export function fakeNames(enzymes: Record<string, string> = {}) {
    const ontology = useOntologyStore();
    vi.spyOn(ontology, "updateNcbiOntology").mockImplementation(async ids => ids.forEach(id => {
        const { name, family } = TAXA[id] ?? { name: `Species ${id}`, family: OSCILLO };
        const lineage = Object.values(NcbiRank).map(rank => rank === NcbiRank.Family ? family ?? id : 0);
        ontology.ncbiOntology.set(id, { id, name, rank: "", lineage });
    }));
    vi.spyOn(ontology, "updateEcOntology").mockImplementation(async codes => codes
        .filter(code => enzymes[code])
        .forEach(code => ontology.ecOntology.set(code, { code, name: enzymes[code], namespace: EcNamespace.Isomerases })));
    vi.spyOn(ontology, "updateGoOntology").mockResolvedValue();
    vi.spyOn(ontology, "updateIprOntology").mockResolvedValue();
}

/** Peptides that have the same amounts and annotations. Without a species, only their family is known. */
export const peptides = (
    count: number, taxon: NcbiId, amounts: number[], ...annotations: string[]
): StudyPeptide[] => Array.from({ length: count }, () => ({
    sequence: "AALTER",
    species: TAXA[taxon].family ? [taxon] : [],
    family: TAXA[taxon].family ?? taxon,
    annotations,
    isAnimalOrPlant: false,
    amounts: new Float64Array(amounts)
}));

/** A study with these peptides. Everything that comes from humans is no microbe. */
export function studyOf(...all: StudyPeptide[][]): Study {
    const rows = all.flat();
    const sumOf = (own: StudyPeptide[]) =>
        rows[0].amounts.map((_, i) => own.reduce((sum, { amounts }) => sum + amounts[i], 0));
    const perTaxon = (taxonOf: (peptide: StudyPeptide) => NcbiId | undefined) =>
        new Map([...new Set(rows.map(taxonOf))].filter(id => id !== undefined)
            .map(id => [id, sumOf(rows.filter(peptide => taxonOf(peptide) === id))]));
    return {
        peptides: rows,
        nearMisses: new Map(),
        species: perTaxon(({ species }) => species[0]),
        families: perTaxon(({ family }) => family),
        otherRanks: noOtherRanks(), otherRanksOfAll: noOtherRanks(), higherTaxa: new Map(), ownPeptides: new Map(),
        animalsAndPlants: new Set([HUMAN, HOMINIDAE]),
        totals: sumOf(rows),
        measured: sumOf(rows),
        microbes: sumOf(rows.filter(({ family }) => family !== HOMINIDAE))
    };
}

/** The addresses of the site, with empty pages. */
const emptyPages = routes.map(route => ({
    ...route, component: {}, children: route.children?.map(page => ({ ...page, component: {} }))
}) as RouteRecordRaw);

/** A page with the addresses of the site around it. */
export const openPage = (component: Component) =>
    mountComponent(component, {}, {}, [createRouter({ history: createMemoryHistory(), routes: emptyPages })]);

/** The page of a project with the groups "Healthy" and "Ill" of this many samples, after the report is made. */
export async function openReport(component: Component, study: Study, samples = 3, samplesOfIll = samples): Promise<Page> {
    const project = useProjectAnalysisStore();
    project.setName("Gut");
    for (const [name, size] of [["Healthy", samples], ["Ill", samplesOfIll]] as const) {
        const group = project.addGroup(name);
        for (let i = 1; i <= size; i++) {
            project.addAnalysis(group, `${name} ${i}`, "AALTER", { ...DEFAULT_ANALYSIS_CONFIG });
        }
    }
    const { page } = await openPage(component);
    await click(page, "Make the report");
    FakeWorker.started[0].answer(study);
    await flushPromises();
    const comparing = FakeWorker.started[1];
    comparing?.answer(compareStudy(comparing.received as StudyComparisonInput));
    await flushPromises();
    return page;
}

/** Clicks the button with this text. */
export async function click(page: Page, name: string) {
    await page.findAll("button").find(button => button.text() === name)!.trigger("click");
    await flushPromises();
}

/** The text of an element, with ordinary spaces. */
export const text = (element: { text: () => string }) => element.text().replace(/[\s\u2009\u00a0]+/g, " ");

/** The rows of a list with shares, for example "A. hallii 28% → 6.0%". What the rows say below the name is in brackets. */
export const shareRows = (page: Pick<Page, "findAll">) => page.findAll(".share-list tbody tr").map(row => {
    const note = row.find(".share-list__note");
    return `${text(row.get(".share-list__name"))} ${row.findAll("td").map(text).join(" → ")}`
        + (note.exists() ? ` (${text(note)})` : "");
});
