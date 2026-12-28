import * as d3 from "d3";
import { computed, toRaw } from "vue";
import useFunctionNames from "@/composables/ontology/useFunctionNames";
import useTaxonNames from "@/composables/ontology/useTaxonNames";
import type { NcbiId } from "@/logic/ontology/taxonomic/Ncbi";
import { enzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import type { EnzymePathways } from "@/logic/processors/functional/PathwayAnnotations";
import { codeOf, functionName } from "@/logic/processors/study/FunctionNames";
import {
    annotationsToAsk, changeOf, changesOfKind, familiesToAsk, isProven, questionShares
} from "@/logic/processors/study/StudyQuestion";
import type { QuestionKind, StudyQuestion } from "@/logic/processors/study/StudyQuestion";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import useStudyQuestionStore from "@/store/StudyQuestionStore";
import useStudyStore from "@/store/StudyStore";

/** What can be asked about the comparison, and the answers to what the user asked. */
export default function useStudyQuestions() {
    const study = useStudyStore();
    const asked = useStudyQuestionStore();
    const pathwayStore = usePathwayPilotMappingStore();

    const familyIds = computed(() => study.comparison ? familiesToAsk(study.comparison) : []);
    const taxa = useTaxonNames(() => familyIds.value);
    const functions = useFunctionNames(() => [...new Set(
        (study.comparison ? [...study.comparison.annotations.EC, ...study.comparison.annotations.KEGG] : [])
            .map(({ annotation }) => annotation)
    )]);
    const isLoading = computed(() => taxa.isLoading.value || functions.isLoading.value);
    const nameOf = (annotation: string) => functionName(annotation, functions.definitionOf(annotation)?.name);

    const families = computed(() => d3.sort(
        familyIds.value.map(id => ({ value: id, title: taxa.nameOf(id) })), ({ title }) => title
    ));
    /** The enzymes or pathways of a family, by name. */
    const annotationsOf = (kind: QuestionKind, family: NcbiId) => kind === "family" ? [] : d3.sort(
        annotationsToAsk(study.comparison!, kind, family).map(annotation => {
            const name = nameOf(annotation), code = codeOf(annotation);
            return { value: annotation, title: name === code ? code : `${name} (${code})` };
        }),
        ({ title }) => title.toLowerCase()
    );
    const canAsk = (kind: QuestionKind, family: NcbiId) => kind === "family"
        ? changeOf(study.comparison!, { kind, family }) !== undefined
        : annotationsToAsk(study.comparison!, kind, family).length > 0;

    const isLeftOut = (family: NcbiId) => study.comparison!.familiesLeftOut.some(one => one.family === family);

    const pathways = computed((): EnzymePathways => {
        const { ecMapping, pathwayMapping } = pathwayStore;
        return ecMapping && pathwayMapping ? enzymePathways(toRaw(ecMapping), toRaw(pathwayMapping)) : new Map();
    });

    /** What a question is about, for example "acetate kinase in Oscillospiraceae". */
    const topicOf = ({ family, annotation }: StudyQuestion) => annotation
        ? `${nameOf(annotation)} in ${taxa.nameOf(family)}`
        : `the family ${taxa.nameOf(family)}`;

    const results = computed(() => {
        const [first, second] = study.places;
        return asked.questions.map(question => ({
            question,
            change: changeOf(study.comparison!, question)!,
            shares: questionShares(question, { study: toRaw(study.study!), first, second, pathways: pathways.value }),
            tests: changesOfKind(study.comparison!, question.kind).length
        }));
    });
    const answers = computed(() => results.value.map(result => ({
        ...result,
        topic: topicOf(result.question),
        isProven: isProven(result.change, result.shares.averages, asked.questions.length)
    })));

    return { isLoading, families, annotationsOf, canAsk, isLeftOut, answers };
}

export type StudyAnswer = ReturnType<typeof useStudyQuestions>["answers"]["value"][number];
