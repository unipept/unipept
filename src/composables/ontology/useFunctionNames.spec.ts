import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { effectScope } from "vue";
import { flushPromises } from "@vue/test-utils";
import useOntologyStore from "@/store/OntologyStore";
import usePathwayPilotMappingStore from "@/store/PathwayPilotMappingStore";
import useFunctionNames from "./useFunctionNames";

vi.mock("lru-cache-idb", () => import("../../../tests/unit/lruCacheIdbMock"));
vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import("../../../tests/unit/fakePathwayPilot"));

const scope = effectScope();
const CODES = ["EC:9.9.9.1", "GO:0000001", "IPR:IPR000001", "KEGG:map1"];

beforeEach(async () => {
    setActivePinia(createPinia());
    await usePathwayPilotMappingStore().fetchMappings();
    const ontology = useOntologyStore();
    for (const [update, definitions] of [
        ["updateEcOntology", "ecOntology"], ["updateGoOntology", "goOntology"], ["updateIprOntology", "iprOntology"]
    ] as const) {
        vi.spyOn(ontology, update).mockImplementation(async codes => codes.forEach(code =>
            (ontology[definitions] as Map<string, unknown>).set(code, { code, name: `Name of ${code}` })));
    }
});
afterEach(() => vi.restoreAllMocks());

const namesOf = ({ definitionOf }: ReturnType<typeof useFunctionNames>) => CODES.map(code => definitionOf(code)?.name);

it("looks up every kind in its own ontology", async () => {
    const functions = scope.run(() => useFunctionNames(() => CODES))!;
    expect(functions.isLoading.value).toBe(true);
    expect(namesOf(functions)).toEqual([undefined, undefined, undefined, undefined]);

    await flushPromises();

    expect(functions.isLoading.value).toBe(false);
    expect(namesOf(functions)).toEqual(["Name of EC:9.9.9.1", "Name of GO:0000001", "Name of IPR:IPR000001", "Sugar for later"]);
});

it("keeps the names of the other kinds when one lookup fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.mocked(useOntologyStore().updateGoOntology).mockRejectedValue(new Error("Offline"));

    const functions = scope.run(() => useFunctionNames(() => CODES))!;
    await flushPromises();

    expect(namesOf(functions)).toEqual(["Name of EC:9.9.9.1", undefined, "Name of IPR:IPR000001", "Sugar for later"]);
    expect(warn).toHaveBeenCalledOnce();
});
