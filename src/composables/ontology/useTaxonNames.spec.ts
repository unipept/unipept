import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { effectScope, nextTick, ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import { NcbiRank } from "@/logic/ontology/taxonomic/Ncbi";
import useOntologyStore from "@/store/OntologyStore";
import useTaxonNames from "./useTaxonNames";

vi.mock("lru-cache-idb", () => import("../../../tests/unit/lruCacheIdbMock"));

const lineage = Object.values(NcbiRank).map(rank => rank === NcbiRank.Family ? 815 : null) as number[];

describe("useTaxonNames", () => {
    const scope = effectScope();
    /** Ends the oldest lookup that is under way, with or without a result. */
    const lookups: { ids: number[], finish: (error?: Error) => void }[] = [];

    beforeEach(() => {
        setActivePinia(createPinia());
        lookups.length = 0;
        const ontology = useOntologyStore();
        vi.spyOn(ontology, "updateNcbiOntology").mockImplementation(ids => new Promise((resolve, reject) => {
            lookups.push({ ids, finish: error => {
                if (error) {
                    return reject(error);
                }
                ids.forEach(id => ontology.ncbiOntology.set(id, { id, name: `Name ${id}`, rank: "species", lineage }));
                resolve();
            } });
        }));
    });
    afterEach(() => vi.restoreAllMocks());

    it("gives the names and lineages once they are looked up", async () => {
        const names = scope.run(() => useTaxonNames(() => [817, 815]))!;
        expect(names.isLoading.value).toBe(true);
        expect(names.nameOf(817)).toBe("Taxon 817");

        lookups[0].finish();
        await flushPromises();

        expect(names.isLoading.value).toBe(false);
        expect(names.nameOf(817)).toBe("Name 817");
        expect(names.taxonAt(817, NcbiRank.Family)).toBe(815);
        expect(names.taxonAt(817, NcbiRank.Order)).toBe(0);
        expect(names.taxonAt(500, NcbiRank.Family)).toBe(0);
    });

    it("waits for the last lookup when the taxa change", async () => {
        const ids = ref([817]);
        const names = scope.run(() => useTaxonNames(() => ids.value))!;
        ids.value = [853];
        await nextTick();

        lookups[0].finish();
        await flushPromises();
        expect(names.isLoading.value).toBe(true);

        lookups[1].finish();
        await flushPromises();
        expect(names.nameOf(853)).toBe("Name 853");
    });

    it("shows the ids when the lookup fails", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const names = scope.run(() => useTaxonNames(() => [817]))!;

        lookups[0].finish(new Error("Offline"));
        await flushPromises();

        expect(names.isLoading.value).toBe(false);
        expect(names.nameOf(817)).toBe("Taxon 817");
        expect(warn).toHaveBeenCalledOnce();
    });
});
