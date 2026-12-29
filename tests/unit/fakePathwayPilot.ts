// Replaces the PathwayPilotCommunicator, with made-up pathways. Use it with
// vi.mock("@/logic/communicators/PathwayPilotCommunicator", () => import(".../fakePathwayPilot")).
import type { EcInfo, PathwayInfo, PathwayNode, PathwayStepsData } from "@/logic/communicators/PathwayPilotCommunicator";

/** Set `failing` to let every request fail, and set it back after the test. */
export const pathwayPilot = { failing: false };

const inPathways = (...ids: string[]): EcInfo => ({ names: [], pathways: ids.map(id => ({ id, name: "" })) });
export const enzymes = new Map([
    ["9.9.9.1", inPathways("map1", "map8")], ["9.9.9.2", inPathways("map1", "map9")], ["9.9.9.3", inPathways("map1")],
    ["8.8.8.1", inPathways("map2")], ["8.8.8.2", inPathways("map2")], ["8.8.8.3", inPathways("map2")],
    ["7.7.7.1", inPathways("map3", "map4")], ["7.7.7.2", inPathways("map3", "map4")], ["7.7.7.3", inPathways("map3", "map4")],
    ["4.4.4.1", inPathways("map5")], ["4.4.4.2", inPathways("map5")], ["4.4.4.3", inPathways("map5")]
]);
const pathway = (name: string, category: string, subCategory: string): PathwayInfo =>
    ({ name, category, subCategory, compoundIds: [] });
export const pathways = new Map([
    ["map1", pathway("Sugar for later", "Metabolism", "Sugars")],
    ["map2", pathway("Energy from food", "Metabolism", "Energy")],
    ["map3", pathway("Vitamins", "Metabolism", "Vitamins")],
    ["map4", pathway("More vitamins", "Metabolism", "Vitamins")],
    ["map5", pathway("Copies of genes", "Genetic Information Processing", "Copies")],
    ["map8", pathway("Everything", "Metabolism", "Global and overview maps")],
    ["map9", pathway("An illness", "Human Diseases", "Illnesses")]
]);

/**
 * A pathway from top to bottom. Every step is "a substance, the enzymes, an arrow, a substance". A substance such as "?1"
 * has no name.
 */
export function stepsOf(...lines: string[]): PathwayStepsData {
    const nodes: PathwayNode[] = [];
    const add = (x: number, y: number, info: Partial<PathwayNode["info"]>) =>
        nodes.push({ x, y, info: { ecNumbers: [], compounds: [], ...info } }) - 1;
    const places = new Map<string, number>();
    const substance = (name: string) => {
        const compounds = name.startsWith("?") ? [] : [{ id: "", name }];
        const place = places.get(name) ?? add(200, 200 * nodes.length, { compounds });
        places.set(name, place);
        return place;
    };
    const steps = lines.map(line => {
        const [, from, enzymes, arrow, to] = /^(.*) (\S+) (->|<->) (.*)$/.exec(line)!;
        const substrates = from.split(" + ").map(substance);
        const node = add(200, 200 * nodes.length, { ecNumbers: enzymes.split(",").map(id => ({ id })) });
        const products = to.split(" + ").map(substance);
        return { nodes: [node], substrates, products, direction: arrow === "->" ? "forward" : "both" };
    });
    return { nodes, steps };
}
/** The second enzyme of map2, and all but one of map3, have no place. */
const pathwaySteps = new Map([
    ["map1", stepsOf(
        "Sugar 9.9.9.1 -> Syrup", "Syrup 9.9.9.2 <-> Caramel", "Caramel 5.5.5.5,5.5.5.6 -> Paste", "Paste 9.9.9.3 -> Starch",
        "Water 9.9.9.3 -> Toffee"
    )],
    ["map2", stepsOf("Fat 8.8.8.1 -> Acid", "Acid 8.8.8.3 -> Energy")],
    ["map3", stepsOf("Water 7.7.7.1 -> Vitamin")],
    ["map4", stepsOf("Water 7.7.7.1 -> Vitamin A", "Water 7.7.7.2 -> Vitamin B", "Water 7.7.7.3 -> Vitamin C")]
]);
const visualization = {
    image: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    nodes: [["7.7.7.1"], ["7.7.7.2"], ["6.6.6.6"], ["9.9.9.3", "9.9.9.1"]].map((ids, i) =>
        ({ shape: "rect", x1: 0, y1: 40 * i, x2: 90, y2: 40 * i + 30, info: { ecNumbers: ids.map(id => ({ id })) } }))
};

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
    fetchPathwayVisualization = () => answer(visualization);
    fetchPathwaySteps = (id: string) => answer(pathwaySteps.get(id) ?? { nodes: [], steps: [] });
}
