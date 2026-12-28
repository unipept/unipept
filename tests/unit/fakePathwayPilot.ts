// Replaces the PathwayPilotCommunicator, with made-up pathways. Use it with
// vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import(".../fakePathwayPilot")).
import type { EcInfo, PathwayInfo } from "@/logic/communicators/PathwayPilotCommunicator";

/** Set `failing` to let every request fail, and set it back after the test. */
export const pathwayPilot = { failing: false };

const inPathways = (...ids: string[]): EcInfo => ({ names: [], pathways: ids.map(id => ({ id, name: "" })) });
export const enzymes = new Map([
    ["9.9.9.1", inPathways("map1", "map8")], ["9.9.9.2", inPathways("map1", "map9")], ["9.9.9.3", inPathways("map1")],
    ["8.8.8.1", inPathways("map2")], ["8.8.8.2", inPathways("map2")], ["8.8.8.3", inPathways("map2")],
    ["7.7.7.1", inPathways("map3", "map4")], ["7.7.7.2", inPathways("map3", "map4")], ["7.7.7.3", inPathways("map3", "map4")]
]);
const pathway = (name: string, category: string, subCategory: string): PathwayInfo =>
    ({ name, category, subCategory, compoundIds: [] });
export const pathways = new Map([
    ["map1", pathway("Sugar for later", "Metabolism", "Sugars")],
    ["map2", pathway("Energy from food", "Metabolism", "Energy")],
    ["map3", pathway("Vitamins", "Metabolism", "Vitamins")],
    ["map4", pathway("More vitamins", "Metabolism", "Vitamins")],
    ["map8", pathway("Everything", "Metabolism", "Global and overview maps")],
    ["map9", pathway("An illness", "Human Diseases", "Illnesses")]
]);

const answer = async <T>(value: T) => {
    if (pathwayPilot.failing) {
        throw new Error("PathwayPilot request failed");
    }
    return value;
};

export default class FakePathwayPilotCommunicator {
    fetchPathwayMapping = () => answer(pathways);
    fetchEcMapping = () => answer(enzymes);
    fetchCompoundMapping = () => answer(new Map());
}
